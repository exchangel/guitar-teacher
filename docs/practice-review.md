# Practice review, December 2026

What got in the way while practising, what caused it, and what the app does now.
The guiding idea: with a guitar in your hands, one key should be enough.

## Requests

| Request                                        | Cause                                                                                | Now                                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Less keyboard and mouse                        | Every step had its own button                                                        | Space, Enter, a page-turner pedal or a click on any empty part of the page runs the screen's main action                     |
| Theory: no Start each time                     | The drill waited for a button after every answer                                     | The first question is there on opening. After a wrong answer the right one stays for 5 seconds, then the next question comes |
| Warm-up: "2 per click, 4 per click" is unclear | A technical setting stood where the exercise should be                               | The setting is gone. Four short exercises follow one another, counted `1 + 2 +`                                              |
| Rhythm: start without aiming at the button     | Only the button started an attempt                                                   | Space or a click anywhere starts, and the next attempt follows by itself                                                     |
| Ear: what is happening?                        | Four chords and a note played with no explanation                                    | Three labelled steps light up as they sound: the key, one note, your answer. "What this trains" explains why                 |
| One alarm, no jumping page                     | The chime repeated, and the notice was inserted at the top of the page               | One chime. The notice slides in at the bottom right, over the page. `B` or the pedal opens the next block                    |
| Automatic song recording did not work          | A loop jumping back looked like a manual seek, so no loop was ever counted or stored | Every finished pass is stored by itself, marked or not. The screen shows "Recording", "Take saved", or why it can't record   |
| Firefox                                        | Not supported or tested                                                              | Works, see [Checks](#checks)                                                                                                 |
| Progress                                       | See the next section                                                                 | Checked against data with known results                                                                                      |

## Also fixed

- **Practice time** was counted twice during a session, and kept running while nobody
  played. One clock now measures it and pauses after two minutes without activity.
  Time already stored before this change is left as it was, so older weeks can read high.
- **Progress** opened on the guitar chart even for someone who only taps, so it looked
  empty. It opens on the last practised unit and mode. "30 days" covered 31. The weekly
  recording was still "due" on the Sunday it was made.
- **Theory** answers were not stored. Progress now lists accuracy and speed per note and chord.
- Leaving Improvise or Progress while recording lost the recording. It is saved.
- Ear sounds went on after leaving the screen.
- A rhythm attempt in which no note landed near the beat was saved as a failure and lowered
  the tempo. It isn't counted, and the screen says whether notes were heard at all.
- Theory, Improvise and Progress scrolled sideways on narrow screens.

## What the research says

Most sources were read as abstracts or summaries, not in full.

### Warm-up

A [systematized review of 29 studies](https://ruor.uottawa.ca/items/dc17ed8f-31fa-43d2-89e6-feb42acf5f54/full)
(University of Ottawa, 2021) found no evidence that warming up prevents injury in
musicians. No controlled study of a particular guitar finger pattern turned up, so the
app doesn't claim that one pattern is scientifically best. Teachers
[favour](https://www.premierguitar.com/lessons/guitar-warm-ups) warm-ups that resemble music.

What was chosen, and why:

- **Material that comes back in songs**: the pentatonic box, the major scale, broken open
  chords, hammer-ons and pull-offs, next to two finger exercises.
- **Short and mixed**: 45 seconds each. In a
  [small study of clarinetists](https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027), switching
  between pieces tended to work better than long blocks. Ten players took part and the
  results were mixed, so this is a hint, not proof.
- **Moderate tempo**: pianists who practised
  [below their top speed](https://link.springer.com/article/10.1186/1471-2202-14-133)
  still became faster. Starting slow costs nothing.

### Ear training

Hearing the key first and then naming a note's place in it is called functional or
scale-degree ear training. It is an established way to begin, and it rests on solid
findings about how keys are heard:

- After a key is set up, listeners rate its first and fifth notes as
  [fitting best](https://pubmed.ncbi.nlm.nih.gov/6237169/) (Krumhansl and Kessler, 1982).
  That is why the app starts with 1 and 5.
- Music-theory teaching commonly recommends hearing notes by their role in the key.

Two limits. No controlled trial was found that compares this with interval training for
beginners. And the order 1, 5, then 3, 4, 6, 2, 7 is a teaching convention, not a finding.

### Pause after a mistake

Seeing the correct answer after an error
[helps it stick](https://escholarship.org/uc/item/7fg8h6zq) (Pashler and others, 2005).
Five seconds is a practical choice, adjustable under **Settings → Hands-free**.

### Notices

[Accessibility](https://primer.style/accessibility/toasts/)
[guidance](https://adrianroselli.com/2020/01/defining-toast-messages.html) for notices like
the end of a block: don't take the focus, don't move the page, and stay until answered.

## Keys

| Key                        | Does                                         |
| -------------------------- | -------------------------------------------- |
| Space, Enter, pedal (PgDn) | Main action: start, stop, next, play         |
| Click on an empty part     | The same; on a score it moves the playhead   |
| Escape                     | Stop                                         |
| B                          | Next block, once the time is up              |
| ← →                        | Tempo in Warm-up and Rhythm                  |
| Number keys                | Pick an answer in Ear and in the chord drill |
| N                          | New exercise in Rhythm                       |
| C                          | Mark a song pass as clean                    |

In Tap mode Space is the tap key while an attempt runs. **Answer on the guitar** in Theory
and Ear replaces the keyboard altogether. A pedal has to be in its Page Up/Page Down mode.

## Checks

Run on the production build in Chromium and Firefox 153, with a simulated input:

- Warm-up, theory, ear, rhythm and a session block, using only Space and clicks.
- A song: false start, one-bar loop, marking a pass, a partial run, playback of the take.
- Answering in Theory and Ear, and a scored attempt in Rhythm, with synthesized notes.
- Recordings kept when leaving the screen.
- Progress numbers, in Chromium, against stored data with known results.

Not covered: a real guitar, interface, microphone or pedal. Run **Audio setup** once per
browser, because latency differs between them.
