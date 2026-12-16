// app/controllers/main.js
//
// Wires models to views. State is small and bounded: settings, first-open
// and last-visit times, seen milestones, current view. Everything else is
// derived from the clock on each tick.

import { DEFAULT_SETTINGS, COUNTERS } from "../models/rates.js";
import {
  computeInto, valueAt, elapsedTodayMs, parseBirthdate, formatCompact, formatValue, DAY_MS,
} from "../models/engine.js";
import {
  crossedMilestones, alreadyPassed, upcomingMilestones, missedMilestones,
} from "../models/milestones.js";
import { Renderer, setNumber } from "../views/render.js";
import { BodyView } from "../views/body.js";
import { Journey, canShow3d } from "../views/journey.js";
import { Explorer } from "../views/explorer.js";
import { makeShareCard, downloadCard } from "../views/card.js";
import { Ticker } from "./ticker.js";
import { loadState, saveState, clearState } from "./storage.js";

const $ = (id) => document.getElementById(id);
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const VIEWS = ["open", "today", "life"];

// ---- state -------------------------------------------------------------
const saved = loadState();
const state = {
  settings: { ...DEFAULT_SETTINGS, ...(saved?.settings || {}) },
  firstOpenMs: saved?.firstOpenMs || Date.now(),
  lastVisitMs: saved?.lastVisitMs ?? null,
  seenMilestones: new Set(saved?.seenMilestones || []),
  openedAtMs: Date.now(),
  view: "open",
  preview: false, // showing someone's link, not this visitor's own details
  ambient: false,
  wakeLock: null,
};

function persist() {
  if (state.preview) return;
  state.lastVisitMs = Date.now();
  saveState(state);
}
if (!saved) persist();

// Shareable/demo overrides via URL (?birthdate=1996-06-15&view=life&ambient=1).
// In-memory only: while previewing, nothing is saved, so a shared link
// cannot overwrite the visitor's own details.
const params = new URLSearchParams(location.search);
if (parseBirthdate(params.get("birthdate") || "") != null) {
  state.settings.birthdate = params.get("birthdate");
  state.preview = true;
}

let birth = null; // ms, or null when unknown or in the future
function readBirth() {
  const ms = parseBirthdate(state.settings.birthdate || "");
  birth = ms != null && ms <= Date.now() ? ms : null;
}
readBirth();
// Every load starts as a new visit, whatever is saved. Only a link can say otherwise.
if (VIEWS.includes(params.get("view"))) state.view = params.get("view");

const renderer = new Renderer({
  systems: $("systems"),
  renewal: $("renewal-list"),
  nonRenewing: $("nonrenewing-list"),
  callouts: $("callouts"),
  milestones: $("milestone-list"),
});
for (const node of document.querySelectorAll("[data-value]")) renderer.bind(node);
const body = new BodyView($("body-container"));
const journey = new Journey({ section: $("journey"), view: $("journey-view"), steps: [...document.querySelectorAll(".step")], header: document.querySelector(".top") });
const explorer = new Explorer({ root: $("explore"), header: document.querySelector(".top"), renderer, onPick: (organ) => journey.show(organ) });
journey.onPick = (id) => explorer.pick(id);

// ---- derived values ----------------------------------------------------
const values = new Map();
const life = new Map();
const lastLife = new Map();
let milestonesArmed = false;

// Nobody reads the page asleep, so "This visit" uses waking rates.
const settingsFor = (view) => view === "open" ? { ...state.settings, awake: true } : state.settings;

function spanMs(now) {
  if (state.view === "today") return elapsedTodayMs(now);
  const start = state.view === "life" ? birth ?? now : state.openedAtMs;
  return Math.max(0, now - start);
}

const copyInto = (from, to) => {
  for (const [key, value] of from) to.set(key, value);
};

// ---- tick: once a second -------------------------------------------------
let lastMinute = -1;
function tick(now) {
  computeInto(settingsFor(state.view), spanMs(now), values);
  renderer.update(values);

  const ageMs = birth == null ? null : Math.max(0, now - birth);
  // Whole-life numbers belong to "Your life" alone. The other two views start
  // from zero, so nothing on them may show an age.
  const shownAge = state.view === "life" ? ageMs : null;
  const seconds = Math.floor(spanMs(now) / 1000);
  $("elapsed").hidden = state.view === "life" && ageMs == null;
  $("age-line").hidden = shownAge == null;
  $("birth-form").hidden = ageMs != null;
  $("milestones").hidden = shownAge == null;
  setNumber($("elapsed-seconds"), formatValue(seconds));
  $("elapsed-unit").textContent = seconds === 1 ? "second" : "seconds";
  if (ageMs != null) {
    setNumber($("age-days"), formatValue(ageMs / DAY_MS));
    setNumber($("age-years"), yearsText(ageMs));
    computeInto(state.settings, ageMs, life);
    life.set("daysAlive", Math.floor(ageMs / DAY_MS));
    checkMilestones(now);
  }
  renderer.updateRenewal(shownAge == null ? null : shownAge / DAY_MS);
  updateAmbient(now, shownAge);

  // Once a minute: the screen-reader summary, and the last-visit time that
  // lets a milestone crossed while the page is closed be celebrated later.
  const minute = Math.floor(now / 60000);
  if (minute !== lastMinute) {
    lastMinute = minute;
    persist();
    $("sr-summary").textContent = shownAge == null
      ? `Counters are running. About ${formatCompact(values.get("heartbeats"))} heartbeats ${state.view === "today" ? "today" : "this visit"}.`
      : `You are ${formatValue(ageMs / DAY_MS)} days old. Your heart has beaten about ${formatCompact(life.get("heartbeats"))} times.`;
  }
}

const yearsText = (ageMs) => (ageMs / (365.2425 * DAY_MS)).toFixed(7);

// ---- milestones ----------------------------------------------------------
function checkMilestones(now) {
  let fired;
  if (milestonesArmed) {
    fired = crossedMilestones(lastLife, life, state.seenMilestones);
  } else {
    // First tick for this birthdate. Celebrate what fell since the last
    // visit; mark everything older as seen without a fuss.
    fired = state.preview
      ? []
      : missedMilestones(state.settings, birth, state.lastVisitMs, now, state.seenMilestones);
    for (const id of alreadyPassed(life)) state.seenMilestones.add(id);
    milestonesArmed = true;
  }
  copyInto(life, lastLife);
  for (const m of fired) state.seenMilestones.add(m.id);
  if (fired.length) {
    showMilestone(fired.at(-1));
    persist();
  }
  renderer.updateMilestones(upcomingMilestones(state.settings, birth, now), now);
}

function showMilestone(m) {
  $("milestone-title").textContent = m.title;
  $("milestone-plain").textContent = m.plain;
  $("milestone-banner").hidden = false;
}
$("milestone-close").addEventListener("click", () => {
  $("milestone-banner").hidden = true;
});

// ---- views ---------------------------------------------------------------
const VIEW_NOTES = {
  open: "Counting from the moment you opened this page.",
  today: "Counting from midnight, your local time.",
  life: "Counting from the day you were born, at average rates. About, not exact.",
};
const ELAPSED_LABELS = {
  open: "You have been here for",
  today: "Your day so far has lasted",
  life: "You have been alive for",
};
const viewButtons = [...document.querySelectorAll("[data-view]")];
function setView(view) {
  state.view = view;
  for (const b of viewButtons) b.setAttribute("aria-pressed", String(b.dataset.view === view));
  $("elapsed-label").textContent = ELAPSED_LABELS[view];
  $("view-note").textContent = view === "life" && birth == null
    ? "Add your birthdate and this becomes your whole life."
    : VIEW_NOTES[view];
}
for (const b of viewButtons) {
  b.addEventListener("click", () => {
    setView(b.dataset.view);
    tick(Date.now());
    if (b.dataset.view === "life" && birth == null) openSettings();
  });
}

// ---- settings ------------------------------------------------------------
const clearButton = $("btn-clear");
const todayText = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
$("hero-birthdate").max = todayText();

function openSettings() {
  $("in-birthdate").value = state.settings.birthdate || "";
  $("in-birthdate").max = todayText();
  $("in-heart").value = state.settings.heartRate;
  $("in-weight").value = state.settings.weightKg;
  $("in-sleep").value = state.settings.sleepHoursPerDay;
  disarmClear();
  $("settings").showModal();
}

function applySettings(settings) {
  const hadBirth = birth != null;
  state.settings = settings;
  state.preview = false;
  readBirth();
  milestonesArmed = false;
  state.lastVisitMs = null; // edited details are not missed milestones
  setView(birth != null && !hadBirth ? "life" : birth == null && state.view === "life" ? "open" : state.view);
  tick(Date.now());
  persist();
}

$("btn-settings").addEventListener("click", openSettings);
$("settings-form").addEventListener("submit", () => {
  const read = (id, lo, hi, fallback) => {
    const n = Number($(id).value);
    return $(id).value !== "" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
  };
  applySettings({
    birthdate: $("in-birthdate").value || null,
    heartRate: read("in-heart", 35, 140, DEFAULT_SETTINGS.heartRate),
    weightKg: read("in-weight", 30, 250, DEFAULT_SETTINGS.weightKg),
    sleepHoursPerDay: read("in-sleep", 4, 12, DEFAULT_SETTINGS.sleepHoursPerDay),
  });
});
$("birth-form").addEventListener("submit", (e) => {
  e.preventDefault();
  applySettings({ ...state.settings, birthdate: $("hero-birthdate").value });
});

// Forgetting cannot be undone, so it takes a second click.
function disarmClear() {
  clearButton.textContent = "Forget my details";
  clearButton.dataset.armed = "";
}
clearButton.addEventListener("click", () => {
  if (!clearButton.dataset.armed) {
    clearButton.dataset.armed = "yes";
    clearButton.textContent = "Erase everything? Click again";
    return;
  }
  clearState();
  state.seenMilestones = new Set();
  state.firstOpenMs = Date.now();
  applySettings({ ...DEFAULT_SETTINGS });
  showFirstOpen();
  $("settings").close();
});
for (const b of document.querySelectorAll("[data-close]")) {
  b.addEventListener("click", () => b.closest("dialog").close());
}

// ---- share card ------------------------------------------------------------
let card = null;
$("btn-card").addEventListener("click", async () => {
  const ageMs = birth == null ? null : Date.now() - birth;
  const totals = computeInto(state.settings, ageMs ?? DAY_MS, new Map());
  card = await makeShareCard({
    heartbeats: totals.get("heartbeats"),
    breaths: totals.get("breaths"),
    newCells: totals.get("newCells"),
    daysAlive: ageMs == null ? null : Math.floor(ageMs / DAY_MS),
  });
  card.setAttribute("role", "img");
  card.setAttribute("aria-label", "Your share card, with the drawn body and your headline numbers");
  $("card-preview").replaceChildren(card);
  $("card-dialog").showModal();
});
$("btn-download").addEventListener("click", () => card && downloadCard(card));

// ---- ambient mode ------------------------------------------------------------
async function holdScreenAwake() {
  // Browsers drop the lock whenever the tab is hidden, so this also runs on
  // every return. A bonus where supported, never a requirement.
  if (!state.ambient || document.hidden) return;
  try {
    const lock = await navigator.wakeLock?.request("screen");
    if (state.ambient) state.wakeLock = lock;
    else lock?.release();
  } catch { /* not supported or refused */ }
}

let awakeTimer = 0;
function showLeaveButton() {
  if (!state.ambient) return;
  document.body.classList.add("is-awake");
  clearTimeout(awakeTimer);
  awakeTimer = setTimeout(() => document.body.classList.remove("is-awake"), 4000);
}

function setAmbient(on) {
  if (state.ambient === on) return;
  state.ambient = on;
  document.body.classList.toggle("is-ambient", on);
  if (on) {
    window.scrollTo(0, 0);
    holdScreenAwake();
    showLeaveButton();
    tick(Date.now());
  } else {
    state.wakeLock?.release().catch(() => {});
    state.wakeLock = null;
    $("btn-ambient").focus();
  }
}
$("btn-ambient").addEventListener("click", (e) => {
  e.stopPropagation();
  setAmbient(true);
});
document.addEventListener("click", () => state.ambient && setAmbient(false));
document.addEventListener("pointermove", showLeaveButton);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setAmbient(false);
});

function updateAmbient(now, ageMs) {
  if (!state.ambient) return;
  const date = new Date(now);
  const hour = date.getHours();
  document.body.classList.toggle("is-night", hour >= 22 || hour < 6);
  // A slow wander, derived from the clock like everything else.
  const minute = Math.floor(now / 60000);
  document.body.style.setProperty("--drift-x", `${(Math.sin(minute / 7) * 14).toFixed(1)}px`);
  document.body.style.setProperty("--drift-y", `${(Math.cos(minute / 11) * 10).toFixed(1)}px`);
  setNumber($("ambient-age"), ageMs == null ? "You are alive" : `${yearsText(ageMs)} years`);
  $("ambient-line").textContent = ageMs == null
    ? `About ${formatCompact(values.get("heartbeats"))} heartbeats ${state.view === "today" ? "today" : "this visit"}`
    : `About ${formatCompact(life.get("heartbeats"))} heartbeats so far`;
  setNumber($("ambient-clock"), date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
}

// ---- animation -----------------------------------------------------------
// The 3D body draws on every frame, because it follows the scroll. The drawn
// figure runs at about 30 a second; numbers refresh on every third of those.
// With reduced motion the body holds still and the numbers tick once a second.
const rateOf = (id) => COUNTERS.find((c) => c.id === id).ratePerSecond(settingsFor(state.view));
const pose = { beats: 0, breaths: 0, blinks: 0, seconds: 0 };
const STILL = { beats: 0.6, breaths: 0.2, blinks: 0.5, seconds: 0 };
let raf = 0;
let lastFrame = 0;
let frames = 0;

function frame(t) {
  raf = requestAnimationFrame(frame);
  const in3d = journey.ready && !state.ambient;
  if (in3d) journey.frame(readPose(Date.now()), t);
  if (t - lastFrame < 30) return;
  lastFrame = t;
  drawNow(in3d);
}

function readPose(now) {
  const span = spanMs(now);
  pose.beats = valueAt(rateOf("heartbeats"), span);
  pose.breaths = valueAt(rateOf("breaths"), span);
  pose.blinks = valueAt(rateOf("blinks"), span);
  pose.seconds = (now / 1000) % 1e6;
  return pose;
}

function drawNow(in3d = false) {
  const now = Date.now();
  const span = spanMs(now);
  if (!in3d) body.draw(readPose(now));
  frames = (frames + 1) % 3;
  if (frames === 0) renderer.update(computeInto(settingsFor(state.view), span, values));
}

function updateAnimation() {
  cancelAnimationFrame(raf);
  raf = 0;
  if (motionQuery.matches) {
    body.draw(STILL);
    return;
  }
  drawNow(); // a correct first picture, even before the browser animates
  if (!document.hidden) raf = requestAnimationFrame(frame);
}
motionQuery.addEventListener("change", updateAnimation);
document.addEventListener("visibilitychange", () => {
  updateAnimation();
  holdScreenAwake();
  if (document.hidden) persist();
});

// ---- go --------------------------------------------------------------------
function showFirstOpen() {
  const date = new Date(state.firstOpenMs).toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" });
  $("open-since").textContent =
    `You first opened this page on ${date}. It remembers that, and your milestones, in this browser only.`;
}
showFirstOpen();
setView(state.view);
new Ticker(tick).start();
updateAnimation();

// The scroll story is laid out straight away, so nothing jumps when it loads,
// and is put away again if it cannot run.
const show3d = (on) => {
  document.documentElement.classList.toggle("has-3d", on);
  if (!on) journey.showAllWords();
};
async function start3d() {
  if (motionQuery.matches || !canShow3d()) return;
  show3d(true);
  journey.onLost = () => show3d(false);
  try {
    await journey.init();
    document.documentElement.classList.add("is-3d-ready");
  } catch (error) {
    console.warn("Alive: the 3D body could not be shown; keeping the drawn figure.", error);
    show3d(false);
  }
}
start3d();
motionQuery.addEventListener("change", () => show3d(journey.ready && !motionQuery.matches));
if (params.get("ambient") === "1") setAmbient(true);
