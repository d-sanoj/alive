// app/models/motion.js
//
// Body motion as pure functions of a counter's fractional part. The heart
// on screen is driven by the heartbeat counter itself, so the number ticks
// exactly when the muscle squeezes, with nothing to keep in sync.
// Each takes a phase in [0, 1) and returns 0..1.

const bump = (phase, centre, width) => Math.exp(-(((phase - centre) / width) ** 2));

// Lub-dub: a strong squeeze just after the count, then a softer second one.
export const squeeze = (phase) =>
  Math.min(1, bump(phase, 0.08, 0.07) + 0.35 * bump(phase, 0.32, 0.07));

// In for 40% of the breath, out for the remaining 60%.
export const inhale = (phase) =>
  phase < 0.4
    ? 0.5 - 0.5 * Math.cos((phase / 0.4) * Math.PI)
    : 0.5 + 0.5 * Math.cos(((phase - 0.4) / 0.6) * Math.PI);

// A blink is quick: shut and open again in the first 4% of the interval.
export const lidClosed = (phase) => (phase < 0.04 ? Math.sin((phase / 0.04) * Math.PI) : 0);

export const fraction = (value) => value - Math.floor(value);
