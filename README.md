![guitar teacher](docs/cover.png)

# guitar teacher

I made this so I open the guitar case and know what to practise. It opens on a plan for today,
listens to my guitar, and shows whether I am too early or too late on the click.

| | |
| --- | --- |
| **What it is for** | Open the guitar case and know what to practise today |
| **Made with** | TypeScript, Svelte, Web Audio (AudioWorklet), alphaTab, IndexedDB |
| **How it works** | An audio worklet looks for sudden jumps in the spectrum (FFT) to find each note. Every note is matched to the nearest expected one, and the difference in milliseconds is the score. A clean round makes the tempo one step faster, a few bad ones make it slower. Notes I get wrong by ear come back more often |
| **Hardest part** | Sound arrives late, and every computer has its own delay. A short test with clicks measures it first and takes the median, otherwise every note would look late |
| **Tests** | The note detector runs on computer-made guitar notes with noise, where the right times are known. On muted 16ths at 100 bpm the average error has to stay under 3 ms. Also tested: the matching, the practice plan, the music theory and old settings with wrong values |
| **Status** | Works in Firefox, Chrome and Edge. Nothing leaves the browser |

## What it does

- **Today**: a 30 or 60 minute plan. What I skip comes first tomorrow.
- **Rhythm**: exercises in real notation. Each played note shows how early or late it was, and the
  tempo goes up when I play clean.
- **Songs**: import Guitar Pro or MusicXML, loop a few bars and raise the speed step by step.
- **Ear**: hear a key, then one note, and say which step it is.
- **More**: warm-up, improvising over a drone, the fretboard, progress and settings.

Space, a pedal or a click on an empty spot starts and stops, so the hands can stay on the guitar.

## Run it

Node 20.19 or newer and Firefox, Chrome or Edge.

```sh
npm install
npm run dev
npm test
npm run build
```

Before the first exercise open **More → Audio setup**, pick the input and run the latency test.
The [guide](docs/guide.md) has all details, and the [practice review](docs/practice-review.md) says
why the exercises work the way they do.

## Where things are

| Folder                | What is in it                        |
| --------------------- | ------------------------------------ |
| `content/curriculum/` | the exercises as JSON                |
| `src/core/`           | music logic, no browser code, tested |
| `src/audio/`          | click, input, note detection         |
| `src/ui/`             | screens and components               |
| `src/theme.css`       | the look I use in all my projects    |

No songs are included, only one short study of my own.

## License

[MIT](LICENSE)
