// app/models/path.js
//
// The camera's route through the body, as plain numbers. `at` is the scroll
// position in steps: 0 is the first step, 1.5 is halfway from the second to
// the third. Units are metres; the body stands on y = 0 and faces +z.

// x, y, z: where the camera looks. far: its distance. turn: its orbit angle.
// open: 0 whole, 1 the chest and belly drawn apart. near: 1 when only the
// heart matters. mouth: 1 with the jaw down and the tongue out.
// up: how far the picture moves up for words on tall screens.
// micro: this step plays inside a close-up (views/closeups.js); its camera
// numbers are the spot on the body it dives into.
export const STEPS = [
  { id: "whole", x: 0, y: 1.3, z: 0, far: 1.86, turn: -0.42, lift: 0.02, open: 0, near: 0, mouth: 0, up: 0 },
  { id: "inside", x: 0, y: 1.27, z: 0.04, far: 2.0, turn: 0.34, lift: 0.07, open: 1, near: 0, mouth: 0, up: 0.07 },
  { id: "heart", x: 0.02, y: 1.25, z: 0.12, far: 0.44, turn: -0.12, lift: 0.05, open: 1, near: 1, mouth: 0, up: 0.1 },
  { id: "blood", micro: "blood", x: 0.018, y: 1.283, z: 0.12, far: 0.07, turn: 0.1, lift: 0.1, open: 1, near: 1, mouth: 0, up: 0 },
  { id: "mouth", x: 0, y: 1.475, z: 0.14, far: 0.6, turn: 0.62, lift: 0.1, open: 0, near: 0, mouth: 1, up: 0.1 },
  { id: "taste", micro: "taste", x: 0, y: 1.448, z: 0.2, far: 0.05, turn: 0.3, lift: 0.5, open: 0, near: 0, mouth: 1, up: 0 },
  { id: "gut", micro: "gut", x: 0.01, y: 1.0, z: 0.16, far: 0.05, turn: -0.1, lift: 0.05, open: 0, near: 0, mouth: 0, up: 0 },
  // Here the reader picks a part, and the camera goes to it (see poseAt).
  { id: "explore", x: 0, y: 1.3, z: 0, far: 1.86, turn: 0.36, lift: 0.02, open: 0, near: 0, mouth: 0, up: 0.1 },
];
const KEYS = ["x", "y", "z", "turn", "lift", "open", "near", "mouth", "up"];
// How far the page scrolls, in screens, while a step holds still to be read.
export const HOLD = 1.1;
const DIVE = 0.3; // how far from a close-up's middle the picture changes over

// How the body opens: where each part goes (metres) and when it sets off
// (0 to 0.5 of the way). The vessels and the heart stay where they are.
export const APART = {
  ribs: { x: 0, y: 0.03, z: 0.3, from: 0 },
  "lung-left": { x: 0.15, y: 0.03, z: 0.03, from: 0.15 },
  "lung-right": { x: -0.15, y: 0.03, z: 0.03, from: 0.15 },
  liver: { x: -0.1, y: -0.035, z: 0.1, from: 0.25 },
  gallbladder: { x: -0.1, y: -0.035, z: 0.1, from: 0.25 },
  stomach: { x: 0.12, y: -0.03, z: 0.1, from: 0.3 },
  pancreas: { x: 0.02, y: -0.03, z: 0.07, from: 0.35 },
  "large-intestine": { x: 0, y: -0.06, z: 0.04, from: 0.4 },
  "small-intestine": { x: 0, y: -0.06, z: 0.17, from: 0.45 },
};

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (v, from = 0, to = 1) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

// Writes the pose at a scroll position into `out`, so a frame makes no garbage.
// out.scene: "body" or the close-up on show. out.within: how far through that
// close-up we are, -1 arriving to 1 leaving. out.veil: the wash of colour that
// covers the change from one to the other, 0 to 1; out.through: its close-up.
// `spot` overrides where the last step looks: { x, y, z, far, turn }.
// out.picked: how far the story has come into that last step.
export function poseAt(at, out = {}, spot = null) {
  const here = clamp(at, 0, STEPS.length - 1);
  const i = Math.min(STEPS.length - 2, Math.floor(here));
  const a = STEPS[i];
  const last = i === STEPS.length - 2;
  const b = last && spot ? { ...STEPS[i + 1], ...spot } : STEPS[i + 1];
  const part = here - i;
  // Rest a little at each step, travel between them.
  const from = a.micro ? DIVE : 0.16;
  const to = b.micro ? 1 - DIVE : 0.86;
  const t = smooth(part, from, to);
  for (const key of KEYS) out[key] = mix(a[key], b[key], t);
  out.picked = last ? t : 0;
  // Distance changes by ratio, so a zoom feels even all the way in. Between
  // two close-ups the camera first draws back to show where it is going.
  out.far = a.far * (b.far / a.far) ** t * (a.micro && b.micro ? Math.exp(3.2 * Math.sin(Math.PI * t)) : 1);
  // Coming back, the camera leaves the chest before the body closes.
  if (b.open < a.open) out.open = mix(a.open, b.open, smooth(t, 0.45, 1));

  out.scene = a.micro && part < DIVE ? a.micro : b.micro && part > 1 - DIVE ? b.micro : "body";
  const nearA = part < 0.5;
  const micro = nearA ? a.micro : b.micro;
  const off = nearA ? part : part - 1;
  out.within = clamp(off / DIVE, -1, 1);
  out.through = micro ?? "";
  out.veil = micro ? smooth(1 - Math.abs(Math.abs(off) - DIVE) / 0.09) : 0;
  return out;
}

// How far the picture is moved off centre, in pixels. It starts from the story's
// own place and goes to the middle of `free`, the space left for a picked part.
// `free` is unknown until the last step has been near the screen.
export function offsetAt({ offX, offY }, free, picked, width, height) {
  if (!free) return { offX, offY };
  return { offX: mix(offX, width / 2 - free.x, picked), offY: mix(offY, height / 2 - free.y, picked) };
}

// Scroll position in steps, from the middle of each step on screen.
// A step is "reached" when its middle meets the middle of the window. Every
// step but the first and last then holds still for `hold` pixels of scrolling.
export function scrollAt(middles, viewMiddle, hold = 0) {
  const last = middles.length - 1;
  for (let i = 1; i <= last; i++) {
    const leave = middles[i - 1] + (i > 1 ? hold / 2 : 0);
    const reach = middles[i] - (i < last ? hold / 2 : 0);
    if (viewMiddle <= leave) return i - 1;
    if (viewMiddle < reach) return i - 1 + (viewMiddle - leave) / (reach - leave);
  }
  return last;
}

// How strongly a step's words show: full at rest, gone while the body moves.
export const wordsAt = (at, step) => 1 - smooth(Math.abs(at - step), 0.13, 0.24);
