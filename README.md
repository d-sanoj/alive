# Alive — what your body is doing right now

A living page that shows your body working in real time, designed to be
left open for years.

Your heart beats about 100,000 times a day. You take about 20,000 breaths.
Your body makes about 330 billion new cells, filters about 142 litres of
fluid through your kidneys, grows metres of hair across all strands, and
recycles roughly your own body weight in ATP — every single day, mostly
without you noticing. **Alive** puts those systems on one calm, animated
page: a 3D body you can scroll into, whose heart squeezes each time the
heartbeat count goes up, whose lungs fill on every counted breath, and whose blood moves with the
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

## The scroll story

Scrolling takes you through one X-ray body, drawn live with Three.js: it
draws apart to show the organs, then dives into the beating heart, an artery
full of blood cells, the open mouth, a taste bud, and the lining of the gut.
Each chapter has its own live count and sourced facts.

It ends with every part of you: pick one of 19, from the brain to the skin, in
the list or by clicking the body. The camera goes to it, the rest turns to
glass, and you read how it works, with a source for every fact.

- The route is plain numbers in `app/models/path.js`.
- The parts and their facts are in `app/models/organs.js`.
- The models are in `app/assets/models/` (about 4 MB together). Rebuild them
  with `tools/build-models.mjs`, which says what it needs at the top.
- With reduced motion, data saver, no WebGL 2, or a failed download, the
  drawn figure stays and the chapters are plain text.

## What's inside

```
index.html                  the page
app/
  models/                   rates + sources, engine (clock math), motion,
                            milestones, renewal cycles, the camera route,
                            the parts of the body
  views/                    fixed-DOM renderer, the 3D story (journey, face,
                            closeups, explorer), the drawn figure, share card
  controllers/              main wiring, one-timer ticker, bounded storage
  styles.css                layout and colour; reduced-motion aware
tools/                      builds the 3D models from their sources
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

MIT, except: the bundled Josefin Sans font is under the SIL Open Font
License, and the 3D anatomy is from BodyParts3D, © The Database Center for
Life Science licensed under CC Attribution 4.0 International, simplified and
adapted.
Physiological rates belong to their cited sources; see docs/SOURCES.md.
