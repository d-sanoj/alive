# Alive — what your body is doing right now

A living page that shows your body working in real time, designed to be
left open for years.

Your heart beats about 100,000 times a day. You take about 20,000 breaths.
Your body makes about 330 billion new cells, filters about 142 litres of
blood through your kidneys, grows metres of hair across all strands, and
recycles roughly your own body weight in ATP — every single day, mostly
without you noticing. **Alive** puts those systems on one calm, animated
page: a drawn body whose heart squeezes each time the heartbeat count goes
up, whose lungs fill on every counted breath, and whose blood moves with the
beat. Around it: your exact age to the second, renewal cycles ("which
generation of skin are you on?"), the dates of your next milestones, an
ambient mode for a spare screen that dims at night, and a shareable card of
your numbers.

![Alive screenshot](docs/screenshot.png)

## Honest scope

Simple "your life in numbers" calculators already exist — enter a
birthdate, see counters. This project does not claim that basic idea is
new. The difference is the companion: animated body systems, milestones,
a night rhythm, a shareable card, and engineering for staying open for
years without drifting, leaking, or losing count — with tests that prove
it. Every rate is sourced (see [docs/SOURCES.md](docs/SOURCES.md)) and
labelled *about*, because bodies differ. It is wonder, not medicine.

## The 200-day question

> If someone keeps it open for 200 days, will it still work without stopping?

The page itself will not drift, leak, or break:

- **No accumulation, ever.** Every counter is `rate × (now − start)`,
  computed from the wall clock on each tick. There is no running total to
  drift and no increment to miss while the tab sleeps. Wake after a year
  and the first frame is already correct.
- **Fixed memory.** The DOM is built once; per-second updates touch text
  only when the displayed string changes. No history, no logs, no
  arrays that grow with time. Persisted state is one small JSON object.
- **One self-correcting timer**, aligned to the wall clock, stopped
  entirely while the tab is hidden (zero CPU, zero battery), firing once
  on return.
- **Calendar-correct**: leap years, DST days, timezone travel, and clock
  changes are handled; a backwards clock holds values instead of counting
  down.
- **Milestones fire exactly once**, even if crossed while the tab was
  asleep or the page was closed.
- **The picture cannot disagree with the numbers.** The heart, lungs, eyes
  and blood are posed from the fractional part of their own counters, so
  there is no second clock to keep in sync.

The honest limit: no web page can stop a browser or operating system from
sleeping, updating, or killing a tab over 200 days. What we guarantee is
that the page never becomes wrong — reopen it and the numbers are
instantly correct, milestones and first-open date remembered.

Proof, not promises: `npm test` simulates 200 days and 10 years with a
fake clock, a 60-year life of milestones, sleep/wake gaps, and a
288,000-tick render soak (heap growth measured at 0.03 MB). See
[docs/LONGEVITY.md](docs/LONGEVITY.md).

## Run it

No build step, no dependencies. Serve the folder with anything static:

```sh
npm run serve        # python3 -m http.server 4173
# or: npx serve .
```

Then open http://localhost:4173. Deploy by pointing Cloudflare Pages,
GitHub Pages, or any static host at this folder. Nothing is sent anywhere:
settings live in `localStorage` in your browser only.

## The 3D body slot

The centerpiece is pluggable. Drop a GLB human body model at
`app/assets/body.glb` and the page loads it with Three.js in place of the
drawn figure: slow rotation, system meshes highlighted as their counters
tick, heart mesh pulsing, chest breathing. Name meshes after systems where
possible (`heart`, `lung`, `brain`, `kidney`, `liver`, `gut`, `skin`, `eye`,
`bone`…) — see `app/models/config.js`. A model exported from a 3D studio
such as Tripo works; ideally under ~15 MB. If it cannot be loaded, the drawn
figure stays and the console says why.

## What's inside

```
index.html                  the page
app/
  models/                   rates + sources, engine (clock math), motion,
                            milestones, renewal cycles, 3D config
  views/                    fixed-DOM renderer, the drawn figure, body
                            animation (drawn/3D), share card
  controllers/              main wiring, one-timer ticker, bounded storage
  styles.css                layout and colour; reduced-motion aware
tests/                      engine + longevity simulations (node --test)
docs/                       SOURCES.md, LONGEVITY.md, screenshot
```

Architecture is MVC in `app/`: models hold sourced physiology and pure
clock math, views render a fixed DOM, controllers wire time and input.

## Accessibility

Reduced-motion support (the body holds still, counters stay live), a
once-a-minute screen-reader summary instead of per-second chatter, focus
styles, and meaning never carried by colour alone.

## License

MIT. The bundled Josefin Sans font is under the SIL Open Font License.
Physiological rates belong to their cited sources; see docs/SOURCES.md.
