// app/models/milestones.js
//
// Milestones are thresholds on lifetime counters (or days alive). Each one
// fires exactly once, ever: the set of seen milestone ids is persisted,
// and crossing detection compares previous vs current value so a milestone
// crossed while the tab was asleep still fires on wake — once.

export const MILESTONES = [
  { id: "cells-1t", counter: "newCells", threshold: 1e12,
    title: "One trillion new cells",
    plain: "Your body has rebuilt a trillion cells. That takes about three days." },
  { id: "heart-100m", counter: "heartbeats", threshold: 100e6,
    title: "100 million heartbeats",
    plain: "One hundred million squeezes of the same muscle, without a day off." },
  { id: "blinks-100m", counter: "blinks", threshold: 100e6,
    title: "100 million blinks",
    plain: "Your eyelids have washed your eyes a hundred million times." },
  { id: "pool-1", counter: "bloodPumped", threshold: 2.5e6,
    title: "An Olympic swimming pool of blood pumped",
    plain: "Your heart has pumped about 2.5 million litres — one Olympic pool — around and around your body." },
  { id: "days-10000", counter: "daysAlive", threshold: 10000,
    title: "10,000 days alive",
    plain: "Ten thousand sunrises. Most people pass this around age 27 without noticing." },
  { id: "heart-1b", counter: "heartbeats", threshold: 1e9,
    title: "One billion heartbeats",
    plain: "A billion beats. At a resting pace this arrives around age 27." },
  { id: "breaths-500m", counter: "breaths", threshold: 500e6,
    title: "500 million breaths",
    plain: "Half a billion breaths, almost all of them automatic." },
  { id: "atp-1000t", counter: "atpRecycled", threshold: 1e6,
    title: "1,000 tonnes of ATP recycled",
    plain: "You have spent and remade a thousand tonnes of the body's energy coin, a few grams at a time." },
  { id: "heart-2b", counter: "heartbeats", threshold: 2e9,
    title: "Two billion heartbeats",
    plain: "Two billion beats and counting." },
  { id: "days-20000", counter: "daysAlive", threshold: 20000,
    title: "20,000 days alive",
    plain: "Twenty thousand days. Around age 54." },
  { id: "heart-3b", counter: "heartbeats", threshold: 3e9,
    title: "Three billion heartbeats",
    plain: "Three billion beats. The American Heart Association puts a typical lifetime near 2.5 billion; every beat past that is bonus." },
];

// Which milestones were crossed between prevValues and nowValues and are
// not in `seen`? Pure function; caller persists the returned ids.
// values: Map or plain object keyed by counter id (plus "daysAlive").
export function crossedMilestones(prevValues, nowValues, seen) {
  const get = (v, k) => (v instanceof Map ? v.get(k) : v[k]) ?? 0;
  const fired = [];
  for (const m of MILESTONES) {
    if (seen.has(m.id)) continue;
    const before = get(prevValues, m.counter);
    const after = get(nowValues, m.counter);
    if (before < m.threshold && after >= m.threshold) fired.push(m);
  }
  return fired;
}

// Milestones already passed at first run: mark seen silently so a
// 40-year-old opening the page is not greeted by a decade of banners.
// Only crossings that happen while the page is in use celebrate.
export function alreadyPassed(values) {
  const get = (k) => (values instanceof Map ? values.get(k) : values[k]) ?? 0;
  const passed = new Set();
  for (const m of MILESTONES) {
    if (get(m.counter) >= m.threshold) passed.add(m.id);
  }
  return passed;
}

// Next milestone ahead, for the "coming up" line. Returns null if none.
export function nextMilestone(values, seen) {
  const get = (k) => (values instanceof Map ? values.get(k) : values[k]) ?? 0;
  let best = null;
  for (const m of MILESTONES) {
    if (seen.has(m.id)) continue;
    const current = get(m.counter);
    if (current >= m.threshold) continue;
    const fraction = current / m.threshold;
    if (!best || fraction > best.fraction) best = { milestone: m, fraction };
  }
  return best;
}
