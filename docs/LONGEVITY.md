# Engineered to stay open for years

The design brief: someone leaves this page open for 200 days — on a spare
monitor, a wall tablet, a second screen. It should still be correct, calm,
and cheap to run on day 200.

## The rules

1. **Never accumulate.** Every counter is `rate × (now − start)`, derived
   from the wall clock on each tick (`app/models/engine.js`). There is no
   running total, so there is nothing to drift and no increment to miss
   while the tab sleeps. Sleep for a year; the first frame back is exact.
2. **Anchors, not history.** When a rate changes, one anchor
   `{time, value, rate}` per counter is stored and counting continues from
   it. Memory is O(counters), forever.
3. **Fixed DOM.** Cards are built once. Per-second updates write text
   nodes only when the displayed string changed. Node count on day 200
   equals node count on day 1.
4. **One timer.** A single self-correcting timeout aligned to the wall
   clock (`app/controllers/ticker.js`). Hidden tab: timer stopped, zero
   CPU. Visible again: one immediate tick, instantly correct.
5. **Animation is capped and pausable.** Fixed particle set, canvas/SVG
   transforms only, paused when hidden, off under
   `prefers-reduced-motion`.
6. **Bounded persistence.** One small JSON object in `localStorage`:
   settings, first-open time, seen milestone ids (capped). No logs, no
   history arrays.
7. **Calendar-correct.** Leap years, DST days (23/25 hours), timezone
   travel, and backwards clock changes are handled; values hold instead
   of counting down.
8. **Milestones exactly once.** Crossing detection compares previous vs
   current lifetime values against a persisted seen-set, so a milestone
   crossed during a 200-day sleep fires once on wake — and never again.

## The honest limit

No web page can stop a browser or operating system from sleeping,
updating, or killing a tab over 200 days. The guarantee here is narrower
and real: **the page never becomes wrong**. However it was interrupted,
reopening it shows instantly correct numbers, with milestones and
first-open date remembered. Ambient mode also requests a screen wake lock
where the browser supports it.

## Proof: the test suite

`npm test` (Node's built-in runner, no dependencies) includes:

- **200 days open**: counters checked against independent closed-form
  math at 1/30/100/200 days — exact, zero drift.
- **10 years**: finite, correct, no overflow.
- **60-year milestone life**: one tick per day for 60 years, including a
  200-day gap and a 5-year gap; every crossed milestone fires exactly
  once.
- **Sleep/wake**: values after 200 tickless days equal values from
  ticking every day.
- **Render soak**: 288,000 ticks (200 days at one per minute) through the
  renderer's update path with stub text nodes. Measured on the build
  machine: 2,353,749 text writes, heap growth **0.03 MB**, node count
  unchanged, final values exact.
- **Tick cost**: a full day of per-second ticks (86,400) computes in
  tens of milliseconds total — each tick is microseconds of arithmetic.
- **DST**: spring-forward day in America/Chicago yields 11 elapsed hours
  at noon, as the calendar says.
