# MA Playlist Reorder

A quick gui for editing Music Assistant `.m3u` and `.m3u8` playlist files.

Reorder or remove tracks and download the resulting playlist.
With a playlist of local tracks:
- Drag local tracks into the playlist
- Replace tracks by clicking replace and then the local track

## Use locally

1. Download this repository and open `index.html` in a browser
2. Open the playlist you want to edit
3. Optional: Open your local-track catalogue (see below) to show the two column editor

## Create a local-track catalogue

1. In Library - Tracks menu, turn off any genre/favourite filters then select Filter by music provider > Filesystem (local disk)
3. In the menu again, enter multi-select, then open it again to 'Select all items'
4. Choose Actions > Add to playlist > New playlist
5. Open that playlist then in the top right menu again, select Export playlist

Load the exported `.m3u8` into the app's **Local-track catalogue** field. A replacement keeps the original playlist metadata but changes its direct URI and `filesystem_local` provider mapping to the selected local track.
