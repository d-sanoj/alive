// app/controllers/main.js
//
// Wires models to views. State is small and bounded: settings, first-open
// time, seen milestones, current view. Everything else is derived from
// the clock on each tick.

import { DEFAULT_SETTINGS } from "../models/rates.js";
import {
  computeInto, elapsedTodayMs, parseBirthdate, daysAlive, formatCompact, DAY_MS,
} from "../models/engine.js";
import { crossedMilestones, alreadyPassed, nextMilestone } from "../models/milestones.js";
import { Renderer } from "../views/render.js";
import { BodyView } from "../views/body3d.js";
import { makeShareCard, downloadCard } from "../views/card.js";
import { Ticker } from "./ticker.js";
import { loadState, saveState, clearState } from "./storage.js";

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- state -------------------------------------------------------------
const saved = loadState();
const state = {
  settings: { ...DEFAULT_SETTINGS, ...(saved?.settings || {}) },
  firstOpenMs: saved?.firstOpenMs || Date.now(),
  seenMilestones: new Set(saved?.seenMilestones || []),
  view: "open",
  openedAtMs: Date.now(),
  ambient: false,
  wakeLock: null,
};
if (!saved) persist();

// Shareable/demo overrides via URL (?birthdate=1996-06-15&view=life&ambient=1).
// In-memory only: never persisted, so a shared link cannot overwrite the
// visitor's own saved details.
const params = new URLSearchParams(location.search);
if (params.get("birthdate")) state.settings.birthdate = params.get("birthdate");
if (["open", "today", "life"].includes(params.get("view"))) state.view = params.get("view");
function persist() {
  saveState({
    settings: state.settings,
    firstOpenMs: state.firstOpenMs,
    seenMilestones: state.seenMilestones,
  });
}

const renderer = new Renderer($("systems"), $("renewal-list"), $("nonrenewing-list"), $("system-legend"));
const body = new BodyView($("body-container"), $("body-canvas"));
body.init().then((mode) => {
  if (mode === "3d") {
    $("body-mode-note").textContent =
      "3D body model loaded. Drag is not needed — it turns slowly, systems light up as their counters tick.";
  }
  if (!document.hidden) body.start();
});

// ---- derived values ----------------------------------------------------
const values = new Map();
const prevValues = new Map();
const lifeValues = new Map();
let prevLife = null;
let milestonesArmed = false;

function birthMs() {
  return parseBirthdate(state.settings.birthdate || "");
}

function spanMs(now) {
  if (state.view === "today") return elapsedTodayMs(now);
  if (state.view === "life") {
    const b = birthMs();
    return b == null ? 0 : Math.max(0, now - b);
  }
  return Math.max(0, now - state.openedAtMs);
}

function exactAge(now) {
  const b = birthMs();
  if (b == null || now < b) return null;
  const ms = now - b;
  return {
    seconds: Math.floor(ms / 1000),
    days: Math.floor(ms / DAY_MS),
    years: ms / (365.2425 * DAY_MS),
  };
}

// ---- tick --------------------------------------------------------------
let lastSrMinute = -1;
function tick(now) {
  prevValues.clear();
  for (const [k, v] of values) prevValues.set(k, v);
  computeInto(state.settings, spanMs(now), values);
  const pulsed = renderer.update(values, prevValues.size ? prevValues : null);
  for (const system of pulsed) body.pulse(system);

  const age = exactAge(now);
  renderer.updateRenewal(age ? age.days : null);
  updateAgeLine(now, age);
  updateMilestones(now, age);
  updateAmbient(now, age);

  // Screen-reader summary once a minute, not once a second.
  const minute = Math.floor(now / 60000);
  if (minute !== lastSrMinute) {
    lastSrMinute = minute;
    $("sr-summary").textContent = age
      ? `You are ${age.days.toLocaleString("en-US")} days old. Your heart has beaten about ${formatCompact(lifeValues.get("heartbeats") || 0)} times.`
      : "Counters are running. Add your birthdate in Your details for lifetime numbers.";
  }
}

function updateAgeLine(now, age) {
  const el = $("age-line");
  if (!age) {
    el.textContent = "Add your birthdate under “Your details” and the lifetime numbers become yours.";
    return;
  }
  el.innerHTML =
    `You are <span class="exact">${age.years.toFixed(7)}</span> years old · ` +
    `<span class="exact">${age.days.toLocaleString("en-US")}</span> days · ` +
    `<span class="exact">${age.seconds.toLocaleString("en-US")}</span> seconds of being alive.`;
  void now;
}

function updateMilestones(now, age) {
  const b = birthMs();
  if (b == null || !age) {
    $("next-milestone").textContent = "";
    return;
  }
  computeInto(state.settings, Math.max(0, now - b), lifeValues);
  lifeValues.set("daysAlive", age.days);
  if (!milestonesArmed) {
    // First run with a birthdate: silently mark the past as seen.
    for (const id of alreadyPassed(lifeValues)) state.seenMilestones.add(id);
    milestonesArmed = true;
    persist();
  } else if (prevLife) {
    const fired = crossedMilestones(prevLife, lifeValues, state.seenMilestones);
    for (const m of fired) {
      state.seenMilestones.add(m.id);
      showMilestone(m);
    }
    if (fired.length) persist();
  }
  prevLife = new Map(lifeValues);

  const next = nextMilestone(lifeValues, state.seenMilestones);
  $("next-milestone").textContent = next
    ? `Coming up: ${next.milestone.title} — you are ${(next.fraction * 100).toFixed(1)}% of the way there.`
    : "";
}

function showMilestone(m) {
  $("milestone-title").textContent = `Milestone: ${m.title}`;
  $("milestone-plain").textContent = m.plain;
  $("milestone-banner").hidden = false;
}
$("milestone-close").addEventListener("click", () => {
  $("milestone-banner").hidden = true;
});

// ---- views -------------------------------------------------------------
const VIEW_NOTES = {
  open: "Counting from the moment you opened this page. Leave it open — it is built for that.",
  today: "Counting from midnight, your local time.",
  life: "Counting from your birthdate, at daily-average rates. About, not exact — bodies differ.",
};
for (const btn of document.querySelectorAll(".view-btn")) {
  btn.addEventListener("click", () => {
    state.view = btn.dataset.view;
    for (const b of document.querySelectorAll(".view-btn")) {
      b.classList.toggle("is-active", b === btn);
    }
    $("view-note").textContent =
      state.view === "life" && birthMs() == null
        ? "Add your birthdate under “Your details” first — then this view is your whole life."
        : VIEW_NOTES[state.view];
    tick(Date.now());
  });
}
$("view-note").textContent = VIEW_NOTES.open;

// ---- settings ----------------------------------------------------------
function fillSettingsForm() {
  $("in-birthdate").value = state.settings.birthdate || "";
  $("in-heart").value = state.settings.heartRate;
  $("in-weight").value = state.settings.weightKg;
  $("in-sleep").value = state.settings.sleepHoursPerDay;
}
fillSettingsForm();
$("btn-settings").addEventListener("click", () => {
  const panel = $("settings");
  panel.hidden = !panel.hidden;
  $("btn-settings").setAttribute("aria-expanded", String(!panel.hidden));
});
$("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const clamp = (v, lo, hi, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
  };
  state.settings = {
    birthdate: $("in-birthdate").value || null,
    heartRate: clamp($("in-heart").value, 35, 140, 70),
    weightKg: clamp($("in-weight").value, 30, 250, 60),
    sleepHoursPerDay: clamp($("in-sleep").value, 4, 12, 8),
  };
  milestonesArmed = false;
  prevLife = null;
  persist();
  applyRates();
  tick(Date.now());
});
$("btn-clear").addEventListener("click", () => {
  clearState();
  state.settings = { ...DEFAULT_SETTINGS };
  state.seenMilestones = new Set();
  state.firstOpenMs = Date.now();
  milestonesArmed = false;
  prevLife = null;
  fillSettingsForm();
  applyRates();
  tick(Date.now());
});

function applyRates() {
  $("viz-heart-rate").textContent = state.settings.heartRate;
  body.setRates(state.settings.heartRate, 14);
}
applyRates();

// ---- share card --------------------------------------------------------
$("btn-card").addEventListener("click", () => {
  const now = Date.now();
  const age = exactAge(now);
  const b = birthMs();
  const life = new Map();
  computeInto(state.settings, b == null ? now - state.openedAtMs : now - b, life);
  downloadCard(makeShareCard({
    ageText: age ? `${age.years.toFixed(2)} years old` : "What your body is doing right now",
    heartbeats: life.get("heartbeats"),
    breaths: life.get("breaths"),
    newCells: life.get("newCells"),
    daysAlive: age ? age.days : null,
  }));
});

// ---- ambient mode ------------------------------------------------------
async function setAmbient(on) {
  state.ambient = on;
  $("ambient").hidden = !on;
  if (on) {
    // Keep the screen awake for wall/tablet use where supported.
    try {
      state.wakeLock = await navigator.wakeLock?.request("screen");
    } catch { /* wake lock is a bonus, never a requirement */ }
    tick(Date.now());
  } else {
    try { await state.wakeLock?.release(); } catch { /* already released */ }
    state.wakeLock = null;
  }
}
$("btn-ambient").addEventListener("click", () => setAmbient(true));
$("ambient").addEventListener("click", () => setAmbient(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.ambient) setAmbient(false);
});

function updateAmbient(now, age) {
  if (!state.ambient) return;
  const hour = new Date(now).getHours();
  const night = hour >= 22 || hour < 6;
  $("ambient-age").textContent = age
    ? `${age.years.toFixed(7)} years alive`
    : "You are alive, and working.";
  $("ambient-line").textContent = age
    ? `about ${formatCompact(lifeValues.get("heartbeats") || 0)} heartbeats so far${night ? " · night rhythm: slower, quieter" : ""}`
    : "add your birthdate for lifetime numbers";
  $("ambient-clock").textContent = new Date(now).toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

// ---- animation: heart, breath ring, drifting cells ---------------------
// Fixed particle set, rAF only while visible, off for reduced motion.
const cellsCanvas = $("cells");
const cellsCtx = cellsCanvas.getContext("2d");
const PARTICLES = Array.from({ length: 64 }, (_, i) => ({
  x: (i * 0.61803) % 1,
  y: (i * 0.754877) % 1,
  r: 1 + ((i * 37) % 30) / 10,
  speed: 0.004 + ((i * 13) % 10) / 4000,
  hue: i % 3,
}));
let animRunning = false;
function animate(t) {
  if (!animRunning) return;
  const bpm = state.settings.heartRate * (state.ambient ? 0.9 : 1);
  const beat = Math.pow(Math.max(0, Math.sin((t / 1000) * (bpm / 60) * Math.PI * 2)), 3);
  const breath = 0.5 + 0.5 * Math.sin((t / 1000) * (14 / 60) * Math.PI * 2);
  $("heart").style.transform = `scale(${1 + beat * 0.09})`;
  $("ambient-heart").style.transform = `scale(${1 + beat * 0.09})`;
  const ring = $("breath-ring");
  ring.style.transform = `scale(${0.92 + breath * 0.16})`;
  ring.style.opacity = String(0.45 + breath * 0.55);

  const w = window.innerWidth;
  const h = window.innerHeight;
  if (cellsCanvas.width !== w || cellsCanvas.height !== h) {
    cellsCanvas.width = w;
    cellsCanvas.height = h;
  }
  cellsCtx.clearRect(0, 0, w, h);
  const colors = ["255,107,107", "127,212,255", "242,193,78"];
  for (const p of PARTICLES) {
    p.y -= p.speed / 60;
    if (p.y < -0.02) p.y = 1.02;
    cellsCtx.fillStyle = `rgba(${colors[p.hue]},0.35)`;
    cellsCtx.beginPath();
    cellsCtx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
    cellsCtx.fill();
  }
  requestAnimationFrame(animate);
}
function setAnimation(on) {
  if (reducedMotion) return;
  if (on && !animRunning) {
    animRunning = true;
    requestAnimationFrame(animate);
  } else if (!on) {
    animRunning = false;
  }
}
document.addEventListener("visibilitychange", () => {
  setAnimation(!document.hidden);
  if (document.hidden) body.stop();
  else body.start();
});

// ---- open-since line + go ----------------------------------------------
const first = new Date(state.firstOpenMs);
$("open-since").textContent =
  `You first opened this page on ${first.toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" })}. ` +
  "It remembers that, and your milestones, in this browser only.";

for (const b of document.querySelectorAll(".view-btn")) {
  b.classList.toggle("is-active", b.dataset.view === state.view);
}
$("view-note").textContent = VIEW_NOTES[state.view];

const ticker = new Ticker(tick);
ticker.start();
if (params.get("ambient") === "1") setAmbient(true);
setAnimation(!document.hidden);
