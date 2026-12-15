# Specification

## Goals

1. **No friction to start.** The app opens on today's plan; one button starts it.
2. **Visible progress.** For every exercise and song section: fastest clean tempo,
   timing offset, spread, and a weekly recording.
3. **Measured rhythm.** Notes played on the guitar are scored against the click grid
   to the millisecond.

Success: daily use of 30–60 minutes, with measurable gains on the charts after four
weeks. Out of scope: camera hand tracking, pick direction from audio, accounts, cloud.

## Stack

TypeScript (strict), Vite, Svelte 5, alphaTab (scores and song playback), tonal
(theory), pitchy (pitch), Dexie (IndexedDB), zod (settings and curriculum), Vitest.
Chromium on desktop is the target browser.

Input is opened with `echoCancellation`, `noiseSuppression` and `autoGainControl`
off; each of them distorts onset times and levels.

## Architecture rules

- Music logic only in `src/core/`; the UI calls it.
- Every core and audio module has tests.
- Files under 300 lines; one job per module.
- Curriculum is JSON, not code.
- Settings only through `src/settings/schema.ts`.

## Audio setup and calibration

Recommended setup: guitar into a headphone amp or interface for monitoring, with
its USB audio going to the computer for measurement only. The click plays from the
computer. With a microphone, use headphones.

- **Input list and level meter.**
- **Latency test:** 4 count-in clicks, then 16 clicks; pick one muted string
  (downstroke) on each. A strum spreads the attack and adds jitter.
  The median offset is the system latency. Three runs; their spread shows how
  reliable the input is. `outputLatency` and `baseLatency` are logged. A constant
  human reaction offset cancels out when comparing progress over time.
- **Onset test:** one held, ringing note per click, 24 clicks at 100 bpm; missed
  and extra (double-triggered) notes are counted. No subdivision to play, so
  playing errors don't mix with detection errors.
- **Input comparison:** latency, jitter and detection rate per input; one is the default.
  Chrome's "default" and "communications" aliases are hidden, since they follow the
  system choice. A run with under 3 ms jitter is flagged: the input heard the click.
- **Output:** wired speakers, headphones or the interface. Bluetooth adds a long delay
  that changes on reconnect; recalibrate after any output change.
- **Keyboard calibration** for Tap mode.

**Onset detection:** spectral flux with an adaptive threshold, a refractory period
(40 ms default) and a hop of 128 samples, refined in the time domain. Timestamps
are sample-accurate. The detector is a pure module; the AudioWorklet only feeds it.

## Scoring

Each onset is matched one-to-one to the nearest expected note within
min(½ × 16th, 60 ms).

| Metric                    | Meaning                               |
| ------------------------- | ------------------------------------- |
| Hit / missed / extra      | Notes played, skipped, added          |
| Mean signed offset        | Negative: rushing. Positive: dragging |
| Standard deviation        | Consistency                           |
| Per position and per cell | e.g. late on every "e"                |

**Clean:** hits ≥ 95%, |mean| ≤ 20 ms, SD ≤ 30 ms, extras ≤ 5% (all adjustable).
**Mastered:** clean at the target tempo on N different days (N = 3).

Ghost strokes of a constant strumming hand are not expected; only played notes are
scored.

## Rhythm

**Cells.** One beat of a grid, written with `x` (attack), `-` (rest or sustain) and
`_` (tie from the previous beat). Positions: 1 e + a.

| Group | Cells                                     | Notes                              |
| ----- | ----------------------------------------- | ---------------------------------- |
| A     | `x---` `x-x-` `--x-`                      | Quarter, 8ths, offbeat 8th         |
| B     | `xxxx` `x-xx` `xxx-`                      | Four 16ths, 1 + a, 1 e +           |
| C     | `x--x` `xx--` `xx-x`                      | Dotted 8th + 16th, reverse, gallop |
| D     | `-xxx` `--xx` `-xx-`                      | Groups starting after the beat     |
| E     | `-x-x` `-x--` `---x`                      | Lone "e" and "a": the hardest      |
| T     | `xxx` `x-x` `xx-` `-xx` `-x-` `--x` `x--` | Triplets; `x-x` is the shuffle     |

**Units** (suggested order, none locked): R1 quarters and 8ths, R2–R4 16ths
(groups B, C, D+E), R5 syncopation with ties, R6 triplets, R7 swing and shuffle,
R8 3/4, 6/8 and 12/8, R9 5/4, 7/8 (2+2+3 and 3+2+2) and 7/4, R10 16ths in odd meters.

**Exercises:** 4 bars (2–8), half new cells and half review cells from earlier units.
Tempo ladder from 60 bpm: +4 bpm after a clean attempt, −4 after two failures.

**Modes:** Listen (plucked-string playback with a moving cursor), Tap (keyboard),
Single string (muted string, scored from the input).

**Metronome:** accent, subdivision clicks, count-in, gap click (play N bars, mute M),
and click placement drills: every beat, 2 and 4, offbeats, beat 1 only.

**Counting:** English (1 e + a), German (1 e und e), Takadimi, Kodály, or custom
syllables. Odd meters can show group syllables (ta-ka ta-ki-ta).

**Picking:** 8ths down on the beat, up on "+"; 16ths down on 1 and +, up on e and a;
straight triplets alternate; swing and shuffle go down on the beat and up on the
last triplet partial, so the hand keeps the same motion every beat.

## Theory

- Circle of fifths: key, relative key, IV and V neighbors, signature.
- Fretboard: tuning, capo, fret count; marks labeled by note, degree, interval or none.
- Scales: major, natural minor, pentatonics, blues, harmonic minor; the seven modes
  with their color note marked.
- Diatonic triads or sevenths with roman numerals; a chord shows its tones over the
  dimmed scale.
- CAGED: the five shapes of a major or minor chord with their scale boxes; notes shared
  by neighboring shapes are marked; a fret range limits the view.

**Units:** T1 notes on the neck, T2 major scale and its chords, T3 CAGED and
upper-string triads, T4 minor keys and pentatonics, T5 seventh chords and ii–V–I,
T6 borrowed and secondary chords, T7 modes in context, T8 improvisation, T9 writing.

**Drills:** find the note (click or play it), chords of a key (both directions).

## Ear training

Each stage starts with exploration over a drone or cadence; the quiz comes after.

E1, scale degree in context: a cadence (I–IV–V–I), then one note. Major stages add
degrees in the order {1, 5}, 3, 4, 6, 2, 7; then minor keys, then chromatic degrees. The next stage opens at
≥ 90% over the last 20 answers. Spaced repetition (Leitner boxes) asks weak degrees
more often. A wrong answer plays the right note and the chosen one; every answer
resolves to the tonic. Optional pause to sing the note first.

## Songs

- Import: Guitar Pro (gp3–gp7, gpx), MusicXML, alphaTex.
- Per song: tuning, capo, start speed; the tuning and capo can be shown on the
  theory fretboard.
- Sections by bar range; speed 25–150%, section loop, count-in, click, mute the
  track you play.
- Tempo ladder: N self-marked clean loops raise the section speed.
- Full runs at a speed are saved as milestones.

## Today

| Block     | 30 min | 60 min | Picks                                       |
| --------- | ------ | ------ | ------------------------------------------- |
| Warm-up   | 3      | 5      | Picking with the click                      |
| Rhythm    | 10     | 20     | Suggested unit and review units due         |
| Ear       | 5      | 10     | Current stage                               |
| Theory    | 5      | 10     | Current theory unit                         |
| Song      | 7      | 15     | Section practiced longest ago, then slowest |
| Improvise | 0      | 0      | Optional: over a drone                      |

Block timers with auto-advance, skip and do-later. The first skipped block leads
tomorrow's plan.

## Progress

Charts per rhythm unit (fastest clean tempo, offset trend, spread), a cells × tempo
heatmap, ear accuracy per degree, minutes per week, song section speeds. Every chart
has a table view. Weekly recording with a reminder, played back old next to new.
Weekly summary export as JSON: weakest cells, stalled sections, tendencies.

## Settings

One zod schema; the settings screen is generated from it. Groups: audio, metronome,
display, rhythm curriculum, daily plan, ear training, songs. Settings and all data
can be exported and imported.

## Testing

- Core: bar lengths, picking, counting, generator determinism, matching, metrics,
  clean rule, ladders, mastery, theory against tonal, SRS, planner, summaries.
- Synthetic audio: plucks and clicks at known times with noise go through the
  onset detector; detection rate and timing error (< 3 ms) are asserted.
- Notation: every generated exercise and the demo song parse into full bars.

## Roadmap

Phase 2:

- Riff mode with hand-written riff templates (groove, arpeggio, funk, bossa, blues).
- Rhythm dictation: hear it, write it on the grid.
- CAGED drills: one chord up the neck, shifting scales, fixed region with changing
  chords, landing the third on beat 1.
- String-set triads and inversions on strings 1-2-3, 2-3-4, 3-4-5.
- Theory drills: find the degree in a shape, build a progression, analyze a song.
- Ear: chord quality (E2), melodic intervals with your own reference songs (E3),
  rhythm dictation (E4), common progressions (E5).
- Bend meter in cents; fingerpicking exercises.
- Plain-text tab import with a rhythm grid editor.
- Click removal from the input for microphone and speaker setups.
- Output device selection.

## Known limits

- Strums spread over 10–40 ms and the detector fires on the first string, so strums
  read early and up and down strokes differ. Stats are kept per mode; charts default
  to single-string attempts.
- The 30 ms spread limit is lenient at fast 16ths; revisit it with real data.
- Very soft notes right after a loud ringing note can be missed; the sensitivity
  setting trades this against false hits.
