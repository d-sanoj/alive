// app/models/milestones.js
//
// Milestones are thresholds on lifetime counters (or days alive). Each one
// fires exactly once, ever: the set of seen milestone ids is persisted,
// and crossing detection compares previous vs current value so a milestone
// crossed while the tab was asleep still fires on wake — once.

import { COUNTERS } from "./rates.js";
import { DAY_MS } from "./engine.js";

const NAMED = [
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
  { id: "heart-500m", counter: "heartbeats", threshold: 500e6,
    title: "500 million heartbeats",
    plain: "Half a billion beats from one muscle about the size of your fist." },
  { id: "heart-1500m", counter: "heartbeats", threshold: 1.5e9,
    title: "1.5 billion heartbeats",
    plain: "A billion and a half beats, and it has never once stopped to rest." },
];

// Every further thousand days, so the next milestone is never more than
// about 2.7 years away. 10,000 and 20,000 have their own words above.
const THOUSANDS = [];
for (let days = 1000; days <= 40000; days += 1000) {
  if (days === 10000 || days === 20000) continue;
  const label = days.toLocaleString("en-US");
  THOUSANDS.push({ id: `days-${days}`, counter: "daysAlive", threshold: days,
    title: `${label} days alive`, plain: `You have now woken up to ${label} different days.` });
}

export const MILESTONES = [...NAMED, ...THOUSANDS];

// When a milestone falls, as a timestamp. Counters run at a constant daily
// average, so this is the closed-form inverse of the counter itself.
export function milestoneTime(m, settings, birthMs) {
  if (m.counter === "daysAlive") return birthMs + m.threshold * DAY_MS;
  const counter = COUNTERS.find((c) => c.id === m.counter);
  return birthMs + (m.threshold / counter.ratePerSecond(settings)) * 1000;
}

// The next `count` milestones after `nowMs`, soonest first. Only the nearest
// per counter, so the list is varied rather than three day counts in a row.
export function upcomingMilestones(settings, birthMs, nowMs, count = 3) {
  return MILESTONES
    .map((milestone) => ({ milestone, timeMs: milestoneTime(milestone, settings, birthMs) }))
    .filter((x) => x.timeMs > nowMs)
    .sort((a, b) => a.timeMs - b.timeMs)
    .filter((x, i, all) => all.findIndex((y) => y.milestone.counter === x.milestone.counter) === i)
    .slice(0, count);
}

// Milestones that fell while the page was closed: after the last visit, up
// to now, not celebrated yet. Oldest first.
export function missedMilestones(settings, birthMs, lastVisitMs, nowMs, seen) {
  if (!Number.isFinite(lastVisitMs)) return [];
  return MILESTONES
    .map((milestone) => ({ milestone, timeMs: milestoneTime(milestone, settings, birthMs) }))
    .filter((x) => !seen.has(x.milestone.id) && x.timeMs > lastVisitMs && x.timeMs <= nowMs)
    .sort((a, b) => a.timeMs - b.timeMs)
    .map((x) => x.milestone);
}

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
