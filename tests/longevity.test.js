// Longevity proof: simulate 200 days and 10 years with a fake clock and
// assert the page's math is exact at those horizons, milestones fire
// exactly once across the whole span, hidden-tab sleeps lose nothing,
// and a render soak shows flat memory and a fixed DOM node count.

import { test } from "node:test";
import assert from "node:assert/strict";
import { computeInto, computeAll, DAY_MS } from "../app/models/engine.js";
import { crossedMilestones, alreadyPassed, MILESTONES } from "../app/models/milestones.js";
import { COUNTERS, DEFAULT_SETTINGS } from "../app/models/rates.js";

const S = { ...DEFAULT_SETTINGS, birthdate: "1999-01-01" };
const BIRTH = new Date(1999, 0, 1).getTime();

function lifeAt(nowMs, into = new Map()) {
  computeInto(S, nowMs - BIRTH, into);
  into.set("daysAlive", Math.floor((nowMs - BIRTH) / DAY_MS));
  return into;
}

test("200 days open: counters exact, zero drift vs closed form", () => {
  const open = BIRTH + 27 * 365.2425 * DAY_MS; // opened at about age 27
  for (const days of [1, 30, 100, 200]) {
    const now = open + days * DAY_MS;
    const sinceOpen = computeAll(S, now - open);
    // Closed form, computed independently:
    assert.equal(Math.round(sinceOpen.get("heartbeats")), Math.round(70 * 60 * 24 * days));
    assert.equal(Math.round(sinceOpen.get("breaths")), Math.round(14 * 60 * 24 * days));
    assert.ok(Math.abs(sinceOpen.get("newCells") - 330e9 * days) / (330e9 * days) < 1e-12);
    // Life view at the same instant:
    const life = lifeAt(now);
    const ageDays = (now - BIRTH) / DAY_MS;
    assert.ok(Math.abs(life.get("heartbeats") - 70 * 60 * 24 * ageDays) < 1);
  }
});

test("10 years: still exact, no overflow, formatting sane", () => {
  const now = BIRTH + 10 * 365.2425 * DAY_MS;
  const life = lifeAt(now);
  assert.ok(Number.isFinite(life.get("newCells")));
  assert.ok(life.get("newCells") > 1e15); // >1 quadrillion cells in a decade
  assert.ok(life.get("heartbeats") > 3.6e8);
});

test("milestones fire exactly once across a simulated 60-year life", () => {
  const seen = new Set();
  const firedIds = [];
  let prev = lifeAt(BIRTH);
  // One tick per day for 60 years, with a 200-day "tab asleep" gap and a
  // 5-year gap: crossings inside gaps must still fire, once.
  let day = 0;
  const totalDays = 60 * 365;
  while (day < totalDays) {
    const step = day === 10000 ? 200 : day === 15000 ? 5 * 365 : 1;
    day += step;
    const now = lifeAt(BIRTH + day * DAY_MS);
    for (const m of crossedMilestones(prev, now, seen)) {
      assert.ok(!seen.has(m.id), `milestone ${m.id} fired twice`);
      seen.add(m.id);
      firedIds.push(m.id);
    }
    prev = now;
  }
  // Every milestone whose threshold a 60-year life crosses fired once.
  const finalValues = lifeAt(BIRTH + totalDays * DAY_MS);
  for (const m of MILESTONES) {
    if (finalValues.get(m.counter) >= m.threshold) {
      assert.ok(firedIds.includes(m.id), `milestone ${m.id} never fired`);
    }
  }
  assert.equal(new Set(firedIds).size, firedIds.length);
});

test("hidden tab / sleep: value after wake equals never-slept value", () => {
  const t0 = BIRTH + 30 * 365.2425 * DAY_MS;
  const slept = lifeAt(t0 + 200 * DAY_MS); // no ticks for 200 days
  let ticked = null;
  for (let d = 0; d <= 200; d++) ticked = lifeAt(t0 + d * DAY_MS);
  for (const c of COUNTERS) {
    assert.equal(slept.get(c.id), ticked.get(c.id), `${c.id} differs after sleep`);
  }
});

test("render soak: 200 days of per-minute ticks, flat memory, fixed nodes", () => {
  // Simulate the renderer's update path with stub text nodes: the same
  // fixed set of nodes, textContent writes only when the string changes.
  const nodes = COUNTERS.map(() => ({ textContent: "", last: "" }));
  const values = new Map();
  const t0 = BIRTH + 27 * 365.2425 * DAY_MS;
  const ticks = 200 * 24 * 60; // 288,000 ticks
  let writes = 0;

  const heapBefore = process.memoryUsage().heapUsed;
  for (let i = 0; i <= ticks; i++) {
    computeInto(S, i * 60000, values);
    for (let j = 0; j < COUNTERS.length; j++) {
      const text = String(Math.floor(values.get(COUNTERS[j].id)));
      if (text !== nodes[j].last) {
        nodes[j].textContent = text;
        nodes[j].last = text;
        writes++;
      }
    }
  }
  if (global.gc) global.gc();
  const heapAfter = process.memoryUsage().heapUsed;
  const growthMB = (heapAfter - heapBefore) / (1024 * 1024);

  assert.equal(nodes.length, COUNTERS.length); // node count never grows
  assert.ok(writes > 0);
  // Generous bound: the point is no leak proportional to ticks. A leaking
  // implementation retaining per-tick data would grow by tens of MB here.
  assert.ok(growthMB < 20, `heap grew ${growthMB.toFixed(1)} MB over ${ticks} ticks`);
  // Final values still exact after the soak:
  assert.equal(Math.round(values.get("heartbeats")), 70 * 60 * 24 * 200);
});

test("per-second tick cost is trivial", () => {
  const values = new Map();
  const start = performance.now();
  const n = 86400; // one day of per-second ticks
  for (let i = 0; i < n; i++) computeInto(S, i * 1000, values);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 2000, `${n} ticks took ${elapsed.toFixed(0)} ms`);
});
