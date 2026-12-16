// app/models/engine.js
//
// The longevity core. Design rules, in order of importance:
//
// 1. NEVER ACCUMULATE. Every counter value is computed from the wall
//    clock: value = rate * (now - start). There is no running total to
//    drift, no increment to miss while the tab sleeps, and no error to
//    compound over 200 days. Wake after a year and the first frame is
//    already correct.
// 2. ANCHORS, NOT HISTORY. When a rate changes (settings edited, ambient
//    mode toggled), we store one anchor {time, value} per counter and
//    continue from it. Memory is O(counters), forever.
// 3. PURE FUNCTIONS. Everything here takes `now` as an argument, so tests
//    can simulate 200 days or 10 years in milliseconds with a fake clock.

import { COUNTERS } from "./rates.js";

export const SECOND = 1000;
export const DAY_MS = 86400 * SECOND;

// Value of one counter after `elapsedMs` at a constant rate.
export function valueAt(ratePerSecond, elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  return ratePerSecond * (elapsedMs / SECOND);
}

// All counters for a span of time, given settings.
// Returns a Map id -> value. Allocates one Map per call; callers that run
// every second reuse via computeInto below to avoid garbage.
export function computeAll(settings, elapsedMs) {
  const out = new Map();
  computeInto(settings, elapsedMs, out);
  return out;
}

export function computeInto(settings, elapsedMs, out) {
  for (const c of COUNTERS) {
    out.set(c.id, valueAt(c.ratePerSecond(settings), elapsedMs));
  }
  return out;
}

// Anchored counter: survives rate changes without jumps or drift.
// anchor = { timeMs, value, ratePerSecond }
export function anchoredValue(anchor, nowMs) {
  const dt = nowMs - anchor.timeMs;
  // Clock moved backwards (user changed system time, timezone travel):
  // hold the anchored value rather than counting down or going negative.
  if (dt <= 0) return anchor.value;
  return anchor.value + anchor.ratePerSecond * (dt / SECOND);
}

// Re-anchor at `nowMs` with a new rate, preserving the current value.
export function reanchor(anchor, nowMs, newRatePerSecond) {
  return {
    timeMs: nowMs,
    value: anchoredValue(anchor, nowMs),
    ratePerSecond: newRatePerSecond,
  };
}

// Local midnight at the start of the day containing `nowMs`, in the
// viewer's timezone. Uses calendar fields, so DST days (23/25 hours),
// leap years, and timezone changes are handled by the platform calendar.
export function startOfLocalDay(nowMs) {
  const d = new Date(nowMs);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Milliseconds since local midnight. On a spring-forward day this can be
// less than wall-clock elapsed; that is correct for a "today" view.
export function elapsedTodayMs(nowMs) {
  return Math.max(0, nowMs - startOfLocalDay(nowMs));
}

// Parse a birthdate "YYYY-MM-DD" as local midnight. Returns ms or null.
// Rejects impossible dates (2026-02-30) instead of silently rolling over.
export function parseBirthdate(str) {
  if (typeof str !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
    return null;
  }
  return date.getTime();
}

// Age in whole days alive at `nowMs`, calendar-correct across leap years.
export function daysAlive(birthMs, nowMs) {
  if (birthMs == null || nowMs < birthMs) return 0;
  return Math.floor((nowMs - birthMs) / DAY_MS);
}

// Format a counter value for display. Large counts get thousands
// separators; small physical quantities keep their decimals so slow
// counters (nails, saliva) visibly move. Formatters are cached, one per
// decimal count, because this runs many times a second for years.
const formatters = new Map();
function formatter(decimals) {
  if (!formatters.has(decimals)) {
    formatters.set(decimals, new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }));
  }
  return formatters.get(decimals);
}

export function formatValue(value, decimals = 0) {
  if (!Number.isFinite(value) || value < 0) value = 0;
  if (decimals > 0 && value < 10000) return formatter(decimals).format(value);
  return formatter(0).format(Math.floor(value));
}

// Compact form for share cards and milestone banners: 1.24 billion.
export function formatCompact(value) {
  if (!Number.isFinite(value) || value < 0) value = 0;
  const units = [
    [1e15, "quadrillion"],
    [1e12, "trillion"],
    [1e9, "billion"],
    [1e6, "million"],
    [1e3, "thousand"],
  ];
  for (const [scale, name] of units) {
    if (value >= scale) {
      const v = value / scale;
      const text = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
      return `${text.includes(".") ? text.replace(/\.?0+$/, "") : text} ${name}`;
    }
  }
  return formatValue(value, value < 10 ? 2 : 0);
}
