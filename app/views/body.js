// app/views/body.js
//
// The drawn body: the SVG figure from figure.js, moved by the counters. It is
// the ambient screen, and the whole picture wherever the 3D scroll story in
// journey.js cannot run.
// draw() takes counter values, not time: the fractional part of a counter is
// the phase of that movement, so picture and number cannot disagree. Nothing
// here grows with time; the set of blood cells is fixed.

import { squeeze, inhale, lidClosed, fraction } from "../models/motion.js";
import { figureSvg, VESSELS } from "./figure.js";

const CELL_GAP = 62; // figure units between two blood cells, and per beat
const CELL_COLORS = { artery: "#ffb3a0", vein: "#b4c1ff" };

const scaleAt = (x, y, s) => `translate(${x} ${y}) scale(${s.toFixed(4)}) translate(${-x} ${-y})`;

export class BodyView {
  constructor(container) {
    this.container = container;

    container.innerHTML = figureSvg();
    const part = (name) => container.querySelector(`[data-part="${name}"]`);
    const organ = (name) => container.querySelector(`[data-organ="${name}"]`);
    this.heart = organ("heart");
    this.lungs = organ("lungs");
    this.belly = [organ("liver"), organ("stomach")];
    this.halo = part("halo");
    this.haloInner = part("halo-inner");
    this.gut = part("peristalsis");
    this.lids = [...container.querySelectorAll('[data-part="lid"]')];
    this.cells = this.buildCells(part("cells"));
  }

  // A fixed set of cells. Each vessel is sampled once into a point table, so
  // a frame is table lookups rather than path measurement.
  buildCells(layer) {
    const cells = [];
    const paths = this.container.querySelectorAll("[data-vessel]");
    paths.forEach((path, i) => {
      const { flow, kind } = VESSELS[i];
      const length = path.getTotalLength();
      const steps = Math.ceil(length / 3);
      const points = Array.from({ length: steps + 1 }, (_, s) => path.getPointAtLength((s / steps) * length));
      const count = Math.round(length / CELL_GAP);
      for (let c = 0; c < count; c++) {
        const node = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        node.setAttribute("r", 4.4);
        node.setAttribute("fill", CELL_COLORS[kind]);
        layer.append(node);
        cells.push({ node, points, steps, offset: c / count, perBeat: flow / count });
      }
    });
    return cells;
  }

  // beats, breaths, blinks: running counter values. seconds: wall clock.
  draw({ beats, breaths, blinks, seconds }) {
    const beat = squeeze(fraction(beats));
    const breath = inhale(fraction(breaths));

    this.heart.setAttribute("transform", scaleAt(426, 420, 1.05 - beat * 0.13));
    this.lungs.setAttribute("transform", scaleAt(400, 322, 0.975 + breath * 0.055));
    for (const organ of this.belly) organ.setAttribute("transform", `translate(0 ${(breath * 5).toFixed(2)})`);
    this.halo.setAttribute("r", (330 + breath * 34).toFixed(1));
    this.haloInner.setAttribute("r", (262 + breath * 18 + beat * 5).toFixed(1));
    this.gut.setAttribute("stroke-dashoffset", (-(seconds * 11) % 78).toFixed(1));
    const lid = `translate(0 128) scale(1 ${lidClosed(fraction(blinks)).toFixed(3)}) translate(0 -128)`;
    for (const node of this.lids) node.setAttribute("transform", lid);

    // Blood surges on the squeeze, then coasts: one cell gap per beat.
    const phase = fraction(beats);
    const moved = (Math.floor(beats) % 5040) + 1 - (1 - phase) ** 2.6;
    for (const cell of this.cells) {
      const along = cell.offset + cell.perBeat * moved;
      const point = cell.points[Math.floor((along - Math.floor(along)) * cell.steps)];
      cell.node.setAttribute("cx", point.x);
      cell.node.setAttribute("cy", point.y);
    }
  }
}
