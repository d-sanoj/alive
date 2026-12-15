import { test } from "node:test";
import assert from "node:assert/strict";
import {
  valueAt, computeAll, anchoredValue, reanchor, startOfLocalDay,
  elapsedTodayMs, parseBirthdate, daysAlive, formatValue, formatCompact, DAY_MS,
} from "../app/models/engine.js";
import { crossedMilestones, alreadyPassed, nextMilestone } from "../app/models/milestones.js";
import { generation } from "../app/models/renewal.js";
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

test("alreadyPassed marks history silently; nextMilestone looks ahead", () => {
  const values = new Map([["heartbeats", 1.2e9], ["daysAlive", 11000], ["newCells", 5e12]]);
  const passed = alreadyPassed(values);
  assert.ok(passed.has("heart-1b"));
  assert.ok(passed.has("days-10000"));
  const next = nextMilestone(values, passed);
  assert.ok(next && next.fraction > 0 && next.fraction < 1);
});

test("renewal generations", () => {
  assert.deepEqual(generation(0, 28), { generation: 1, fraction: 0 });
  const g = generation(28 * 10 + 14, 28);
  assert.equal(g.generation, 11);
  assert.ok(Math.abs(g.fraction - 0.5) < 1e-9);
  assert.equal(generation(3652 * 3, 3652).generation, 4); // 4th skeleton
});
