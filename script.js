const $ = selector => document.querySelector(selector);
const playlistInput = $('#file');
const catalogueInput = $('#catalog');
const downloadButton = $('#save');
const playlistStatus = $('#status');
const catalogueStatus = $('#catalogStatus');
const workspace = $('#workspace');
const trackList = $('#list');
const cataloguePanel = $('#cataloguePanel');
const catalogueSearch = $('#catalogSearch');
const catalogueHelp = $('#catalogHelp');
const catalogueList = $('#catalogList');

playlistInput.value = catalogueInput.value = '';

let playlist;
let outputFilename = '';
let localTracks = [];
let draggedItem;
let replacementRow;

function parsePlaylist(text) {
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const finalNewline = /\r?\n$/.test(text);
  const lines = text.split(/\r?\n/);
  const header = [];
  const tracks = [];
  let pending = [];
  let foundTrack = false;

  if (finalNewline) lines.pop();

  for (const line of lines) {
    if (!foundTrack && !pending.length && (/^#(?:EXTM3U|PLAYLIST:)/.test(line) || /^#EXTIMG:(?!thumb\|\|)/.test(line))) {
      header.push(line);
    } else if (!line || line.startsWith('#')) {
      pending.push(line);
    } else {
      tracks.push([...pending, line]);
      pending = [];
      foundTrack = true;
    }
  }

  return { header, tracks, tail: pending, newline, finalNewline };
}

function getTrackTitle(lines) {
  const info = lines.find(line => line.startsWith('#EXTINF:'));
  return info ? info.slice(info.indexOf(',') + 1) : lines.at(-1);
}

function updatePlaylistRow(row) {
  const uri = row.lines.at(-1);
  const separator = uri.indexOf('://');
  const source = separator < 0 ? 'file' : uri.slice(0, separator).split('--')[0];

  const sourceLabel = row.querySelector('.source');
  row.querySelector('.track').textContent = getTrackTitle(row.lines);
  sourceLabel.textContent = source;
  sourceLabel.classList.toggle('local', source === 'filesystem_local');
}

function makePlaylistRow(lines) {
  const row = document.createElement('li');
  row.draggable = true;
  row.lines = lines;
  row.innerHTML = '<span class="grip">⠿</span><span class="details"><span class="track"></span><small class="source"></small></span><button class="replace">Replace</button><button class="remove">Remove</button>';
  row.querySelector('.replace').disabled = !localTracks.length;
  updatePlaylistRow(row);
  return row;
}

function renderCatalogue() {
  const query = catalogueSearch.value.toLowerCase();
  catalogueList.replaceChildren(
    ...localTracks
      .filter(track => `${track.title} ${track.path}`.toLowerCase().includes(query))
      .map(track => {
        const row = document.createElement('li');
        row.draggable = true;
        row.track = track;
        row.innerHTML = '<span class="grip">⠿</span><span class="details"><span class="track"></span><small class="path"></small></span>';
        row.querySelector('.track').textContent = track.title;
        row.querySelector('.path').textContent = track.path;
        return row;
      })
  );
}

function updatePlaylistStatus(message = '') {
  const count = trackList.children.length;
  playlistStatus.textContent = `${count} track${count === 1 ? '' : 's'}${message ? ` · ${message}` : ''}`;
}

function clearReplacement() {
  replacementRow?.classList.remove('selected');
  replacementRow = null;
  catalogueHelp.textContent = 'Drag tracks into the playlist to add them.';
}

function clearDropMarkers() {
  document.querySelectorAll('.drop-before, .drop-after').forEach(row => {
    row.classList.remove('drop-before', 'drop-after');
  });
}

function clearDragState() {
  draggedItem?.row.classList.remove('dragging');
  clearDropMarkers();
  draggedItem = null;
}

function startsAfter(event, row) {
  return event.clientY > row.getBoundingClientRect().top + row.offsetHeight / 2;
}

function startDrag(event, type, row, track) {
  draggedItem = { type, row, track };
  row.classList.add('dragging');
  event.dataTransfer.effectAllowed = type === 'playlist' ? 'move' : 'copy';
}

playlistInput.addEventListener('change', async () => {
  const file = playlistInput.files[0];
  if (!file) return;

  playlist = parsePlaylist(await file.text());
  outputFilename = file.name.replace(/(\.m3u8?)$/i, '-edited$1');
  if (outputFilename === file.name) outputFilename += '-edited.m3u';

  trackList.replaceChildren(...playlist.tracks.map(makePlaylistRow));
  downloadButton.disabled = false;
  updatePlaylistStatus();
  clearReplacement();
});

catalogueInput.addEventListener('change', async () => {
  const file = catalogueInput.files[0];
  if (!file) return;

  const seen = new Set();
  localTracks = [];

  for (const lines of parsePlaylist(await file.text()).tracks) {
    const providerLine = lines.find(line => line.startsWith('#EXTPROV:filesystem_local||'));
    if (!providerLine) continue;

    const [, path, provider] = providerLine.slice(9).split('||');
    const uri = `${provider}://track/${path}`;
    if (seen.has(uri)) continue;

    seen.add(uri);
    localTracks.push({
      title: getTrackTitle(lines),
      path,
      lines: [...lines.slice(0, -1), uri]
    });
  }

  localTracks.sort((a, b) => a.title.localeCompare(b.title));
  cataloguePanel.hidden = false;
  workspace.classList.add('with-catalogue');
  catalogueSearch.value = '';
  renderCatalogue();
  trackList.querySelectorAll('.replace').forEach(button => button.disabled = !localTracks.length);
  catalogueStatus.textContent = localTracks.length ? `${localTracks.length} local tracks available` : 'No filesystem_local tracks found';
});

catalogueSearch.addEventListener('input', renderCatalogue);

trackList.addEventListener('click', event => {
  const row = event.target.closest('.track-list > li');
  if (!row) return;

  if (event.target.matches('.replace')) {
    replacementRow?.classList.remove('selected');
    replacementRow = row;
    row.classList.add('selected');
    catalogueHelp.textContent = `Click a local track to replace “${getTrackTitle(row.lines)}”.`;
  } else if (event.target.matches('.remove')) {
    const title = getTrackTitle(row.lines);
    if (row === replacementRow) clearReplacement();
    row.remove();
    updatePlaylistStatus(`Removed ${title}`);
  }
});

catalogueList.addEventListener('click', event => {
  const row = event.target.closest('.catalogue-list > li');
  if (!row || !replacementRow) return;

  const oldTitle = getTrackTitle(replacementRow.lines);
  replacementRow.lines = [...row.track.lines];
  updatePlaylistRow(replacementRow);
  updatePlaylistStatus(`Replaced ${oldTitle} with ${row.track.title}`);
  clearReplacement();
});

trackList.addEventListener('dragstart', event => {
  startDrag(event, 'playlist', event.target.closest('.track-list > li'));
});

catalogueList.addEventListener('dragstart', event => {
  const row = event.target.closest('.catalogue-list > li');
  startDrag(event, 'catalogue', row, row.track);
});

trackList.addEventListener('dragover', event => {
  event.preventDefault();
  const row = event.target.closest('.track-list > li');
  if (!draggedItem) return;

  if (draggedItem.type === 'playlist') {
    if (row && row !== draggedItem.row) {
      trackList.insertBefore(draggedItem.row, startsAfter(event, row) ? row.nextSibling : row);
    }
    return;
  }

  clearDropMarkers();
  if (row) row.classList.add(startsAfter(event, row) ? 'drop-after' : 'drop-before');
});

trackList.addEventListener('drop', event => {
  event.preventDefault();

  if (draggedItem?.type === 'catalogue') {
    const row = event.target.closest('.track-list > li');
    trackList.insertBefore(
      makePlaylistRow([...draggedItem.track.lines]),
      row ? (startsAfter(event, row) ? row.nextSibling : row) : null
    );
    updatePlaylistStatus(`Added ${draggedItem.track.title}`);
  }

  clearDragState();
});

trackList.addEventListener('dragend', clearDragState);
catalogueList.addEventListener('dragend', clearDragState);

downloadButton.addEventListener('click', () => {
  const text = [
    ...playlist.header,
    ...[...trackList.children].flatMap(row => row.lines),
    ...playlist.tail
  ].join(playlist.newline)
    + (playlist.finalNewline ? playlist.newline : '');
  const url = URL.createObjectURL(new Blob([text], { type: 'audio/x-mpegurl' }));
  const link = document.createElement('a');

  link.href = url;
  link.download = outputFilename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
