// app/controllers/storage.js
//
// Persistence with a hard size bound. Everything the page remembers fits
// in one small JSON object: settings, first-open and last-visit times, seen milestone ids.
// No history, no logs, no arrays that grow with time. If storage is
// unavailable (private mode, quota), the page simply runs without memory.

const KEY = "alive.v1";
const MAX_MILESTONES = 64; // far more than exist; a bound, not a target

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      settings: parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {},
      firstOpenMs: Number.isFinite(parsed.firstOpenMs) ? parsed.firstOpenMs : null,
      lastVisitMs: Number.isFinite(parsed.lastVisitMs) ? parsed.lastVisitMs : null,
      seenMilestones: Array.isArray(parsed.seenMilestones)
        ? parsed.seenMilestones.filter((x) => typeof x === "string").slice(0, MAX_MILESTONES)
        : [],
    };
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    const bounded = {
      settings: state.settings,
      firstOpenMs: state.firstOpenMs,
      lastVisitMs: state.lastVisitMs,
      seenMilestones: [...state.seenMilestones].slice(0, MAX_MILESTONES),
    };
    localStorage.setItem(KEY, JSON.stringify(bounded));
    return true;
  } catch {
    return false;
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
