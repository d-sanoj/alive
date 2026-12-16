import { test } from "node:test";
import assert from "node:assert/strict";
import {
  valueAt, computeAll, anchoredValue, reanchor, startOfLocalDay,
  elapsedTodayMs, parseBirthdate, daysAlive, formatValue, formatCompact, DAY_MS,
} from "../app/models/engine.js";
import { crossedMilestones, alreadyPassed, upcomingMilestones, missedMilestones, milestoneTime, MILESTONES } from "../app/models/milestones.js";
import { generation, ordinal, plainSpan } from "../app/models/renewal.js";
import { squeeze, inhale, lidClosed } from "../app/models/motion.js";
import { DEFAULT_SETTINGS } from "../app/models/rates.js";

const S = { ...DEFAULT_SETTINGS, birthdate: "1996-06-15" };

test("valueAt is pure rate x time, zero for non-positive spans", () => {
  assert.equal(valueAt(2, 5000), 10);
  assert.equal(valueAt(2, 0), 0);
  assert.equal(valueAt(2, -1000), 0);
  assert.equal(valueAt(2, NaN), 0);
});

test("heartbeats at 70 bpm for one day", () => {
  const v = computeAll(S, DAY_MS);
  assert.equal(Math.round(v.get("heartbeats")), 100800);
  assert.equal(Math.round(v.get("breaths")), 20160);
  assert.ok(Math.abs(v.get("newCells") - 330e9) < 1);
  assert.ok(Math.abs(v.get("kidneyFiltered") - 142) < 0.001);
});

// One day of every counter, worked out by hand from docs/SOURCES.md. Changing
// a rate means changing it here too, with its source.
test("every counter gives its published daily figure", () => {
  const daily = {
    heartbeats: 100800, bloodPumped: 7056, breaths: 20160, airMoved: 10080, blinks: 14400,
    newCells: 330e9, redCells: 172.8e9, gutCells: 39.6e9, skinShed: 3.7e9, tasteRenewals: 0.1,
    kidneyFiltered: 142, urineMade: 1.5, saliva: 1, brainFluid: 0.5, bileMade: 0.55,
    hairGrown: 30, nailGrown: 0.114, atpRecycled: 60, sleepHours: 8,
  };
  const v = computeAll(S, DAY_MS);
  assert.deepEqual([...v.keys()].sort(), Object.keys(daily).sort());
  for (const [id, want] of Object.entries(daily)) {
    assert.ok(Math.abs(v.get(id) - want) <= want * 1e-3, `${id}: ${v.get(id)}, expected ${want}`);
  }
});

test("a visit counts waking blinks and no sleep", () => {
  const v = computeAll({ ...S, awake: true }, 60000);
  assert.equal(v.get("blinks"), 15);
  assert.equal(v.get("sleepHours"), 0);
});

test("anchored counter: rate change causes no jump and no drift", () => {
  let a = { timeMs: 0, value: 0, ratePerSecond: 1 };
  assert.equal(anchoredValue(a, 10000), 10);
  a = reanchor(a, 10000, 2);
  assert.equal(anchoredValue(a, 10000), 10);
  assert.equal(anchoredValue(a, 20000), 30);
});

test("clock moving backwards holds value, never counts down", () => {
  const a = { timeMs: 100000, value: 50, ratePerSecond: 1 };
  assert.equal(anchoredValue(a, 50000), 50);
  assert.equal(anchoredValue(a, 100000), 50);
});

test("parseBirthdate rejects impossible dates", () => {
  assert.equal(parseBirthdate("2026-02-30"), null);
  assert.equal(parseBirthdate("not-a-date"), null);
  assert.equal(parseBirthdate("1899-01-01"), null);
  assert.ok(parseBirthdate("2000-02-29") != null); // leap day is real
  assert.equal(parseBirthdate("2023-02-29"), null); // not a leap year
});

test("daysAlive is leap-correct", () => {
  const birth = parseBirthdate("2000-01-01");
  const later = parseBirthdate("2001-01-01");
  assert.equal(daysAlive(birth, later), 366); // 2000 was a leap year
});

test("elapsedTodayMs across a DST spring-forward day (America/Chicago)", () => {
  process.env.TZ = "America/Chicago";
  // 2026-03-08: clocks jump 02:00 -> 03:00 in US zones.
  const noon = new Date(2026, 2, 8, 12, 0, 0).getTime();
  const elapsed = elapsedTodayMs(noon);
  // 11 wall-clock hours have passed since midnight on a 23-hour day.
  assert.equal(elapsed, 11 * 3600 * 1000);
  assert.equal(new Date(startOfLocalDay(noon)).getHours(), 0);
});

test("formatValue and formatCompact", () => {
  assert.equal(formatValue(1234567.8, 0), "1,234,567");
  assert.equal(formatValue(1.5, 2), "1.50");
  assert.equal(formatCompact(1.24e9), "1.24 billion");
  assert.equal(formatCompact(330e9), "330 billion");
  assert.equal(formatCompact(0), "0.00");
});

test("milestone fires exactly once, including after sleep", () => {
  const seen = new Set();
  const before = new Map([["heartbeats", 999_999_000]]);
  const afterSleep = new Map([["heartbeats", 1_000_500_000]]);
  const fired = crossedMilestones(before, afterSleep, seen);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].id, "heart-1b");
  seen.add(fired[0].id);
  // Next tick, and a year later: never again.
  assert.equal(crossedMilestones(afterSleep, new Map([["heartbeats", 1.1e9]]), seen).length, 0);
  assert.equal(crossedMilestones(before, new Map([["heartbeats", 3e9]]), seen)
    .filter((m) => m.id === "heart-1b").length, 0);
});

test("alreadyPassed marks history silently", () => {
  const values = new Map([["heartbeats", 1.2e9], ["daysAlive", 11000], ["newCells", 5e12]]);
  const passed = alreadyPassed(values);
  assert.ok(passed.has("heart-1b"));
  assert.ok(passed.has("days-10000"));
});

test("upcoming milestones are soonest first, and land on the counter's own threshold", () => {
  const birth = parseBirthdate(S.birthdate);
  const now = birth + 11140 * DAY_MS;
  const next = upcomingMilestones(S, birth, now, 3);
  assert.equal(next.length, 3);
  assert.equal(new Set(next.map((x) => x.milestone.counter)).size, 3);
  assert.ok(next[0].timeMs > now);
  for (let i = 1; i < next.length; i++) assert.ok(next[i].timeMs >= next[i - 1].timeMs);
  for (const m of MILESTONES.filter((x) => x.counter !== "daysAlive")) {
    const value = computeAll(S, milestoneTime(m, S, birth) - birth).get(m.counter);
    assert.ok(Math.abs(value - m.threshold) / m.threshold < 1e-9, m.id);
  }
});

test("a milestone crossed while the page was closed is found once on return", () => {
  const birth = parseBirthdate(S.birthdate);
  const at = birth + 11000 * DAY_MS;
  const missed = missedMilestones(S, birth, at - DAY_MS, at + DAY_MS, new Set());
  assert.deepEqual(missed.map((m) => m.id), ["days-11000"]);
  assert.equal(missedMilestones(S, birth, at - DAY_MS, at + DAY_MS, new Set(["days-11000"])).length, 0);
  assert.equal(missedMilestones(S, birth, at + 1, at + DAY_MS, new Set()).length, 0);
  assert.equal(missedMilestones(S, birth, null, at + DAY_MS, new Set()).length, 0); // first visit
});

test("every milestone id fits in the bounded seen-set", () => {
  assert.ok(MILESTONES.length <= 64);
  assert.equal(new Set(MILESTONES.map((m) => m.id)).size, MILESTONES.length);
});

test("body motion peaks on the beat and stays in range", () => {
  assert.ok(squeeze(0.08) > 0.9);
  assert.ok(squeeze(0.9) < 0.05);
  for (let p = 0; p < 1; p += 0.01) {
    assert.ok(squeeze(p) >= 0 && squeeze(p) <= 1);
    assert.ok(inhale(p) >= 0 && inhale(p) <= 1);
    assert.ok(lidClosed(p) >= 0 && lidClosed(p) <= 1);
  }
  assert.ok(inhale(0) < 0.01 && inhale(0.4) > 0.99); // counter ticks as a breath begins
});

test("renewal generations", () => {
  assert.deepEqual(generation(0, 28), { generation: 1, fraction: 0 });
  const g = generation(28 * 10 + 14, 28);
  assert.equal(g.generation, 11);
  assert.ok(Math.abs(g.fraction - 0.5) < 1e-9);
  assert.equal(generation(3652 * 3, 3652).generation, 4); // 4th skeleton
});

test("ordinals and plain spans read the way people say them", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 102, 111, 2786].map(ordinal),
    ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "102nd", "111th", "2,786th"]);
  assert.deepEqual([0.4, 1, 28, 120, 548, 3652].map(plainSpan),
    ["less than a day", "1 day", "28 days", "4 months", "1.5 years", "10 years"]);
});
