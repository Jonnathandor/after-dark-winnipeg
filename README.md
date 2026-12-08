# After Dark Winnipeg

A fictional one-night music festival with six artists on three stages. The festival planner and a 300 × 250 HTML5 display ad share the same artist previews and genre choices.

[Open the festival planner](https://jonnathandor.github.io/after-dark-winnipeg/) · [Try the display ad](https://jonnathandor.github.io/after-dark-winnipeg/ad/)

## Try it

1. Choose **Soul** in the ad. Listen to the preview, then open the lineup. Lume and Afterglow appear.
2. Select **All artists** and save **Vela** and **Northline**. Open **My lineup** to see the 25-minute clash from 7:05 to 7:30 PM Winnipeg time.
3. Remove a set to clear the conflict. Refresh to see that the remaining choices persist in this browser.
4. Save **Nightbus** and **Afterglow** to test the 15-minute conflict after midnight.

## Run locally

Open `index.html` or `ad/index.html` directly. For the same storage and URL behavior as the hosted project, serve the repository root with `python3 -m http.server 8000 --bind 127.0.0.1`, then visit `http://localhost:8000/`. No build step or external service is required.

Run the tests with Node.js 18 or later.

```sh
node --test tests/*.cjs
```

## Implementation

- `catalog.js` defines the artist records and calculates overlaps on a continuous festival clock across midnight. Sets that touch at their endpoints can both be attended.
- `planner.js` handles filtering, audio controls, accessible lineup updates and browser storage. A conflict leaves both sets available for the visitor to decide.
- `audio.js` manages one user-initiated preview at a time. The waveform beneath each artist is sampled from the recording and shows elapsed playback time. The six stereo instrumentals were composed and synthesized for this demo, with no third-party performances or sampled recordings.
- `ad/` uses an ordinary GET form to carry the selected genre to the planner, including when ad JavaScript is disabled. The portfolio placement includes an optimized image and loads audio on demand.

The date, artists and venues are fictional. The concert and portrait images are AI-generated editorial illustrations. Barlow Condensed is distributed under the SIL Open Font License in `assets/fonts/OFL.txt`.
