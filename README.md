# Guitar Teacher

A local practice app for guitar. It opens on today's plan, measures your timing
against the click to the millisecond from your guitar's input, and keeps the numbers
that show progress: fastest clean tempo, rushing or dragging, spread, and a weekly
recording. Nothing leaves the browser.

## What it does

- **Today**: a 30 or 60 minute plan built from where you are (warm-up, rhythm,
  ear, theory, song). When a block's time is up it chimes and waits; go on, or take
  five more minutes. Skip a block or do it later; anything skipped comes first tomorrow.
- **Warm-up**: one finger per fret across all six strings with the click, shown as tab
  with pick directions. The finger order changes each day.
- **Rhythm**: exercises built from rhythm cells (`x-x-`, `-x-x`, triplets, ties) in
  ten units from quarter notes to odd meters. Listen, tap along with the keyboard, or play
  a muted string. Exercises are written in standard rhythm notation with counting and
  pick directions; under the staff each played note shows how early or late it was.
  Practise one bar on its own, or repeat the exercise. A clean attempt raises the
  tempo; repeated misses lower it, never below a floor (60 bpm by default). A tempo
  you set by hand sticks, and the ladder goes on from there.
- **Songs**: import Guitar Pro, MusicXML or alphaTex files. A cursor follows playback.
  Drag across the score to loop bars, then keep them as a section with its own speed;
  mark each pass clean or not, and enough clean passes raise the speed. Each loop is
  recorded; clean loops and full runs are kept, the rest discarded. The key is
  estimated from the notes and can be opened on the theory fretboard.
- **Improvise**: a drone in any key with the scale on the fretboard, and a record
  button to listen back.
- **Ear**: scale degrees in a key, heard after a cadence. Explore over a drone first,
  then quiz. Answer by clicking or by playing the note. Wrong answers replay both
  notes; each answer resolves to the tonic. After each answer the round is written on
  a grand staff: cadence, the note, and the way back to the tonic.
- **Theory**: fretboard with scales, modes, diatonic chords and CAGED shapes, a
  circle of fifths, and two drills: find the note, and chords of a key.
- **Progress**: charts per rhythm unit, a cells-by-tempo heatmap, ear accuracy,
  practice time, song section speeds, weekly recordings side by side, and a weekly
  summary as JSON.

## Running it

Needs Node 20.19 or newer and a Chromium browser (Chrome or Edge on a desktop).

```sh
npm install
npm run dev        # http://localhost:5173
```

| Command           | What it does                   |
| ----------------- | ------------------------------ |
| `npm run build`   | Production build into `dist/`  |
| `npm run preview` | Serve the production build     |
| `npm test`        | Unit and synthetic-audio tests |
| `npm run check`   | Type check (svelte-check)      |
| `npm run lint`    | ESLint                         |
| `npm run format`  | Prettier                       |

The app is static: `dist/` can be served from any folder or opened through
`npm run preview`.

### Windows and Smart App Control

Smart App Control blocks unsigned native Node add-ons. Two choices in `package.json`
keep the toolchain on WebAssembly or signed binaries:

- Vite 7 instead of Vite 8, whose bundler ships only as a native add-on.
- `overrides.rollup` points Rollup at `@rollup/wasm-node`.

On other systems these cost a little build speed and nothing else.

## First steps with a guitar

1. Monitor yourself through an amp or headphones; the computer input is only for
   measuring. With a microphone, wear headphones so the click doesn't count as a note.
2. Open **Audio setup**, pick the input and run the latency test (pick one muted
   string on each click). Then run the note detection test (one ringing note per click)
   to see that no note is missed or counted twice.
3. For Tap mode, run the keyboard calibration too. The tap key is Space by
   default and can be changed there.

## Data

Practice data lives in IndexedDB, settings in localStorage. **Settings → Backup**
downloads everything (recordings and song files included) as one JSON file, and
restores it.

No song transcriptions are included. Import your own files; the repository has only
one short original study (`content/songs/demo.alphatex`).

A personal list of songs to learn can go in `content/songs/wishlist.json` (git-ignored).
The Songs screen shows it with search links and a button to attach each file:

```json
[{ "title": "Song", "artist": "Artist", "stage": "first", "focus": "What it teaches" }]
```

`stage` is `first`, `goal` or `later`.

## Layout

```
content/curriculum/   rhythm, theory and ear curricula as JSON
content/songs/        the demo study, and the optional local wishlist
src/core/             music logic: rhythm, scoring, theory, ear, curriculum, session.
                      Pure TypeScript, no DOM, unit-tested
src/audio/            Web Audio: scheduler, synth sounds, input, onset detector
                      (pure module plus a thin AudioWorklet), pitch, calibration, recorder
src/notation/         the alphaTab song player (loaded on demand)
src/data/             Dexie database, models, backup
src/settings/         one zod schema; the settings screen is generated from it
src/ui/               Svelte screens, components and screen state
docs/spec.md          the specification and the roadmap
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the code rules.
