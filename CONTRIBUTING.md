# Contributing

## Rules

- **Music logic lives in `src/core/`.** UI code calls core functions and does no
  music calculations of its own. Core has no DOM access.
- **Core and audio logic are tested.** Audio code that touches the browser stays thin;
  the logic behind it (onset detection, scheduling, calibration math) is a pure module
  with tests, using synthetic audio where needed.
- **Files stay under 300 lines**, one job per module. ESLint enforces the limit.
- **Curriculum is data.** Warm-ups, rhythm units, theory units and ear stages are JSON in
  `content/curriculum/`, validated by a zod schema. Adding a level needs no code.
- **Settings come only from `src/settings/schema.ts`.** No scattered constants for
  anything a player might want to change. The settings screen is generated from the
  schema, so a new setting needs a title there and nothing else.
- **One main action per screen**, registered with `useMainAction`. Don't add key
  handling for Space or Enter to a component.
- **Only `practiceClock.ts` logs practice time**, so nothing is counted twice.
- **Check Firefox as well as Chromium** when touching audio, keys or recording.
- **New dependencies need a reason** written in the pull request or commit message.

## Dependencies and why

| Package                    | Why                                                               |
| -------------------------- | ----------------------------------------------------------------- |
| svelte                     | Small UI layer with fine-grained reactivity                       |
| @coderline/alphatab        | Reads Guitar Pro, MusicXML and alphaTex; renders and plays scores |
| tonal                      | Scales, chords, intervals and keys, so theory isn't hand-rolled   |
| pitchy                     | Monophonic pitch detection for answers played on the guitar       |
| dexie                      | IndexedDB with a sane API                                         |
| zod                        | Settings and curriculum validation, and the settings form         |
| atkinson-hyperlegible-next | Typeface built for legibility at a distance                       |

Charts are small SVG components (`src/ui/components/charts/`), so there is no chart
library.

## Checks

Run before committing:

```sh
npm run format && npm run lint && npm run check && npm test
```

## Commits

Short imperative subject lines in English ("Add section ladder"), with a body
only when the reason isn't obvious.
