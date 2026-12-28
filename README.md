![guitar teacher](docs/cover.png)

# guitar teacher

I made this so I open the guitar case and know what to practise. It opens on a plan for today,
listens to my guitar, and shows whether I am too early or too late on the click.

Nothing leaves the browser.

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
