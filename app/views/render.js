// app/views/render.js
//
// Fixed DOM, built once. Updates touch text only, and only when the
// displayed string actually changed — so a page left open for 200 days does
// the same tiny amount of work on day 200 as on day 1, and the DOM never
// grows with time (a number only gains a cell when it gains a digit).

import { COUNTERS, SOURCES } from "../models/rates.js";
import { RENEWAL_CYCLES, NON_RENEWING, generation, ordinal, plainSpan } from "../models/renewal.js";
import { formatValue, formatCompact, DAY_MS } from "../models/engine.js";
import { systemArt } from "./figure.js";

const SYSTEM_ORDER = [
  "Heart & blood",
  "Lungs",
  "Cells & renewal",
  "Brain & senses",
  "Digestion",
  "Kidneys & fluids",
  "Skin, hair & nails",
  "Energy & sleep",
];

// Numbers pinned to the figure: which side, at what height, pointing where.
// Coordinates are the figure's own (viewBox -180 0 1160 860).
const CALLOUTS = [
  { id: "heartbeats", side: "right", y: 306, to: [446, 412] },
  { id: "breaths", side: "left", y: 306, to: [336, 400] },
  { id: "blinks", side: "right", y: 122, to: [446, 140] },
  { id: "brainFluid", side: "left", y: 122, to: [362, 78] },
  { id: "bileMade", side: "left", y: 490, to: [330, 545] },
  { id: "kidneyFiltered", side: "right", y: 490, to: [502, 606] },
  { id: "skinShed", side: "left", y: 674, to: [186, 700] },
  { id: "newCells", side: "right", y: 674, to: [436, 650] },
];

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

// Write a live number: one cell per character, so digits never shift. The
// whole value is exposed to assistive tech as a single label.
export function setNumber(node, text) {
  if (node.dataset.text === text) return;
  node.dataset.text = text;
  node.setAttribute("role", "img");
  node.setAttribute("aria-label", text);
  while (node.childElementCount > text.length) node.lastElementChild.remove();
  while (node.childElementCount < text.length) node.append(document.createElement("i"));
  for (let i = 0; i < text.length; i++) {
    const cell = node.children[i];
    const char = text[i] === " " ? " " : text[i];
    if (cell.textContent === char) continue;
    cell.textContent = char;
    cell.className = char >= "0" && char <= "9" ? "d" : "";
  }
}

const display = (value, counter) =>
  value >= 1e12 ? formatCompact(value) : formatValue(value, counter.decimals);

export class Renderer {
  constructor({ systems, renewal, nonRenewing, callouts, milestones }) {
    this.entries = COUNTERS.map((counter) => ({ counter, nodes: [] }));
    this.buildSystems(systems);
    this.buildCallouts(callouts);
    this.renewalRows = this.buildRenewal(renewal);
    this.buildNonRenewing(nonRenewing);
    this.milestoneRows = this.buildMilestones(milestones);
  }

  valueNode(id) {
    const node = el("span", "num");
    this.entries.find((e) => e.counter.id === id).nodes.push(node);
    const value = el("p", "value");
    value.append(node);
    return value;
  }

  buildSystems(root) {
    for (const system of SYSTEM_ORDER) {
      const section = el("article", "system");
      const art = el("div", "art");
      art.innerHTML = systemArt(system);
      const main = el("div");
      const counters = el("div", "counters");
      for (const counter of COUNTERS.filter((c) => c.system === system)) {
        const box = el("div", "counter");
        const source = SOURCES[counter.source];
        const meta = el("p", "meta", `About ${counter.range}. `);
        const link = el("a", "", "Source");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener";
        link.title = `${source.name}. ${source.note}`;
        link.setAttribute("aria-label", `Source: ${source.name}`);
        meta.append(link);
        box.append(this.valueNode(counter.id), el("p", "label", counter.label), el("p", "plain", counter.plain), meta);
        counters.append(box);
      }
      main.append(el("h3", "", system), counters);
      section.append(art, main);
      root.append(section);
    }
  }

  buildCallouts(root) {
    const lines = CALLOUTS.map(({ side, y, to: [x, ty] }) => {
      const [edge, bend] = side === "left" ? [-180, 116] : [980, 684];
      return `<path d="M${edge},${y} H${bend} L${x},${ty}" fill="none" stroke="#ffe9d8" stroke-width="1.6"/>` +
        `<circle cx="${x}" cy="${ty}" r="5" fill="#ffe9d8" stroke="#2f0913" stroke-width="2"/>`;
    });
    root.innerHTML = `<svg viewBox="-180 0 1160 860" aria-hidden="true">${lines.join("")}</svg>`;
    for (const { id, side, y } of CALLOUTS) {
      const box = el("div", `callout ${side}`);
      box.style.top = `${(y / 860) * 100}%`;
      const { label } = COUNTERS.find((c) => c.id === id);
      box.append(this.valueNode(id), el("p", "label", label));
      root.append(box);
    }
  }

  buildRenewal(root) {
    return RENEWAL_CYCLES.map((cycle) => {
      const row = el("div", "renewal-row");
      const count = el("p", "count");
      const middle = el("div");
      middle.append(el("h3", "part", cycle.part), el("p", "plain", cycle.plain));
      const right = el("div");
      const bar = el("div", "bar");
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", `${cycle.part}, progress through this cycle`);
      const fill = el("div");
      bar.append(fill);
      const next = el("p", "next");
      right.append(bar, next);
      row.append(count, middle, right);
      root.append(row);
      return { cycle, count, bar, fill, next, lastKey: "" };
    });
  }

  buildNonRenewing(root) {
    for (const item of NON_RENEWING) {
      const box = el("div");
      box.append(el("h3", "", item.part), el("p", "", item.plain));
      root.append(box);
    }
  }

  buildMilestones(root) {
    return Array.from({ length: 3 }, () => {
      const row = el("li");
      const what = el("p", "what");
      const when = el("p", "when");
      row.append(what, when);
      root.append(row);
      return { row, what, when };
    });
  }

  // values: Map id -> number. Returns the systems whose counters crossed a
  // whole unit since prevValues (the 3D body lights those up).
  update(values, prevValues) {
    const pulsed = new Set();
    for (const { counter, nodes } of this.entries) {
      const value = values.get(counter.id) ?? 0;
      const text = display(value, counter);
      for (const node of nodes) setNumber(node, text);
      if (prevValues && Math.floor(value) > Math.floor(prevValues.get(counter.id) ?? 0)) {
        pulsed.add(counter.system);
      }
    }
    return pulsed;
  }

  // ageDays may be fractional. Null means no birthdate: show the cycle alone.
  updateRenewal(ageDays) {
    for (const row of this.renewalRows) {
      const { cycleDays, range } = row.cycle;
      const now = ageDays == null ? null : generation(ageDays, cycleDays);
      const percent = now ? Math.round(now.fraction * 100) : 0;
      const next = now ? `Next one in about ${plainSpan((1 - now.fraction) * cycleDays)}` : "";
      const key = now ? `${now.generation}|${percent}|${next}` : "none";
      if (key === row.lastKey) continue;
      row.lastKey = key;
      row.count.textContent = now ? `Your ${ordinal(now.generation)}` : plainSpan(cycleDays);
      row.bar.hidden = !now;
      row.bar.setAttribute("aria-valuenow", percent);
      row.fill.style.width = `${percent}%`;
      const sentence = `${range[0].toUpperCase()}${range.slice(1)}.`;
      row.next.textContent = now ? `${next}. ${sentence}` : sentence;
    }
  }

  // upcoming: [{ milestone, timeMs }], soonest first.
  updateMilestones(upcoming, now) {
    this.milestoneRows.forEach(({ row, what, when }, i) => {
      const item = upcoming[i];
      row.hidden = !item;
      if (!item) return;
      const date = new Date(item.timeMs).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
      const text = `About ${date}, in ${plainSpan((item.timeMs - now) / DAY_MS)}`;
      if (what.textContent !== item.milestone.title) what.textContent = item.milestone.title;
      if (when.textContent !== text) when.textContent = text;
    });
  }
}
