# Satorivoyage

Portfolio of the musician, performer and composer Zakaria Bouras, who plays as Satorivoyage.

It opens with an eclipse. Its light falls through the letters of his name, and scrolling brings out the sun.

His own black and white electric guitar, modelled in 3D from his photos, lies on a dark stage. Its cable leaves the jack and runs through the whole page, as it does in the performance *Gap*. Strings and cable can be played.

## Run it

```
npm install
npm run dev       # http://localhost:5173
npm run build     # the finished site, in dist/
```

`/lab/guitar.html` shows the guitar alone while developing.

## Where things are

| Path | What it holds |
| --- | --- |
| `index.html` | All text, links and songs |
| `src/guitar` | The guitar, traced in centimetres from a photo taken from above |
| `src/stage` | Lights, and where the camera stands in each chapter (`poses.ts`) |
| `src/cable` | The cable. It follows the `data-cable` marks in `index.html`: `--x` and `--y` in percent of the section, `--mx` and `--my` on upright screens |
| `src/sky` | The eclipse of the opening, one shader on its own canvas |
| `src/audio` | The music, computed in the browser without recordings. `harmony.ts` holds the chords, `band.ts` what accompanies the visitor, `electric.ts` the guitar and its amplifier |
| `src/chapters` | What each part of the page does |
| `src/styles` | `base.css` for colours and type, `chapters.css` for the layouts |

## Add a song

Copy a line of the track list in `index.html` and change the title, the length and the Spotify address. `data-player` is the last part of that address, such as `track/2rxDY5OTh6WqEiHK7h0lsp`.

## Add a video

Copy the `<div class="in video">` of *Totem & Friends* in `index.html` and change `data-video` to the last part of the YouTube address. YouTube is only contacted once somebody presses play.

## Photos

Originals are not in this repository. To convert new ones, add a line to `scripts/optimize-images.mjs` and run:

```
npm run images -- "path/to/the/originals" name-of-the-photo
```

Use it in `index.html` as `<photo name="name-of-the-photo" alt="What it shows" sizes="50vw">`. Location data is removed from every picture.
