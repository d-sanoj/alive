// app/views/render.js
//
// Fixed DOM, built once. Per-second updates touch text nodes only, and
// only when the displayed string actually changed — so a page left open
// for 200 days does the same tiny amount of work on day 200 as on day 1,
// and the DOM node count never grows.

import { COUNTERS, SOURCES } from "../models/rates.js";
import { RENEWAL_CYCLES, NON_RENEWING, generation } from "../models/renewal.js";
import { formatValue, formatCompact } from "../models/engine.js";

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

export class Renderer {
  constructor(systemsEl, renewalEl, nonRenewingEl, legendEl) {
    this.valueNodes = new Map(); // counter id -> {node, counter, lastText}
    this.buildSystems(systemsEl);
    this.renewalRows = this.buildRenewal(renewalEl);
    this.buildNonRenewing(nonRenewingEl);
    this.buildLegend(legendEl);
  }

  buildSystems(root) {
    for (const system of SYSTEM_ORDER) {
      const counters = COUNTERS.filter((c) => c.system === system);
      if (!counters.length) continue;
      const section = document.createElement("section");
      section.className = "system";
      const h = document.createElement("h2");
      h.textContent = system;
      section.appendChild(h);
      const grid = document.createElement("div");
      grid.className = "cards";
      for (const counter of counters) {
        const card = document.createElement("article");
        card.className = "card";
        const value = document.createElement("div");
        value.className = "value";
        value.textContent = "0";
        const label = document.createElement("div");
        label.className = "label";
        label.textContent = counter.label;
        const plain = document.createElement("p");
        plain.className = "plain";
        plain.textContent = counter.plain;
        const meta = document.createElement("p");
        meta.className = "meta";
        const source = SOURCES[counter.source];
        meta.append(`About ${counter.range}. `);
        const link = document.createElement("a");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "Source";
        link.title = `${source.name} — ${source.note}`;
        meta.appendChild(link);
        card.append(value, label, plain, meta);
        grid.appendChild(card);
        this.valueNodes.set(counter.id, { node: value, counter, lastText: "" });
      }
      section.appendChild(grid);
      root.appendChild(section);
    }
  }

  buildRenewal(root) {
    const rows = [];
    for (const cycle of RENEWAL_CYCLES) {
      const row = document.createElement("div");
      row.className = "renewal-row";
      const left = document.createElement("div");
      const part = document.createElement("div");
      part.className = "part";
      part.textContent = cycle.part;
      const range = document.createElement("div");
      range.className = "range";
      range.textContent = `${cycle.range}. ${cycle.plain}`;
      left.append(part, range);
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", `${cycle.part} renewal progress`);
      const fill = document.createElement("div");
      fill.style.width = "0%";
      bar.appendChild(fill);
      const gen = document.createElement("div");
      gen.className = "gen";
      gen.textContent = "add your birthdate to see your generation";
      row.append(left, bar, gen);
      root.appendChild(row);
      rows.push({ cycle, fill, gen, lastText: "" });
    }
    return rows;
  }

  buildNonRenewing(root) {
    for (const item of NON_RENEWING) {
      const card = document.createElement("article");
      card.className = "card";
      const label = document.createElement("div");
      label.className = "label";
      label.textContent = item.part;
      const plain = document.createElement("p");
      plain.className = "plain";
      plain.textContent = item.plain;
      card.append(label, plain);
      root.appendChild(card);
    }
  }

  buildLegend(root) {
    const colors = {
      "Heart & blood": "#ff6b6b", "Lungs": "#7fd4ff", "Brain & senses": "#c9a7ff",
      "Digestion": "#ffb86b", "Kidneys & fluids": "#6bffb8", "Cells & renewal": "#ffe66b",
      "Skin, hair & nails": "#ff9ecb", "Energy & sleep": "#9ecbff",
    };
    for (const system of SYSTEM_ORDER) {
      const li = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = colors[system];
      dot.style.color = colors[system];
      li.append(dot, document.createTextNode(system));
      root.appendChild(li);
    }
  }

  // values: Map id -> number. Returns systems whose counters crossed a
  // whole unit since last render (for body pulses). Bounded work.
  update(values, prevValues) {
    const pulsed = new Set();
    for (const [id, entry] of this.valueNodes) {
      const value = values.get(id) ?? 0;
      const text = (value >= 1e12 ? formatCompact(value) : formatValue(value, entry.counter.decimals)) + entry.counter.unit;
      if (text !== entry.lastText) {
        entry.node.textContent = text;
        entry.lastText = text;
      }
      const prev = prevValues?.get(id) ?? 0;
      if (Math.floor(value) > Math.floor(prev) && value - prev < 1e7) {
        pulsed.add(entry.counter.system);
      }
    }
    return pulsed;
  }

  updateRenewal(ageDays) {
    for (const row of this.renewalRows) {
      if (ageDays == null) continue;
      const { generation: gen, fraction } = generation(ageDays, row.cycle.cycleDays);
      row.fill.style.width = `${Math.round(fraction * 100)}%`;
      const text = `generation ${gen.toLocaleString("en-US")} · ${Math.round(fraction * 100)}% through this cycle`;
      if (text !== row.lastText) {
        row.gen.textContent = text;
        row.lastText = text;
      }
    }
  }
}
