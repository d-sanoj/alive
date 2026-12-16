// app/views/explorer.js
//
// The last chapter: pick any part of the body and read about it. This file
// only builds the words and the list; views/journey.js shows the part, in the
// space the styles leave free for it (.part-view).

import { ORGANS, sourcesOf } from "../models/organs.js";
import { el } from "./render.js";

const button = (className, text, onClick) => {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
};

export class Explorer {
  // renderer binds the live counters; onPick(organ) is called on each choice.
  constructor({ root, header, renderer, onPick }) {
    Object.assign(this, { root, onPick });
    this.list = root.querySelector(".parts");
    this.picker = root.querySelector(".picker");
    this.opener = root.querySelector(".picker-open");
    this.pages = new Map(ORGANS.map((organ, i) => [organ.id, this.build(organ, i, renderer)]));
    root.querySelector(".part").append(...[...this.pages.values()].map((p) => p.page));

    root.querySelector(".picker-back").addEventListener("click", () => this.step(-1));
    root.querySelector(".picker-next").addEventListener("click", () => this.step(1));
    this.opener.addEventListener("click", () => this.open(this.opener.getAttribute("aria-expanded") !== "true"));
    addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || this.opener.getAttribute("aria-expanded") !== "true") return;
      this.open(false);
      this.opener.focus({ preventScroll: true });
    });
    document.addEventListener("click", (e) => { if (!this.picker.contains(e.target)) this.open(false); });

    // Small screens keep the list just under the top bar, where that one stays.
    const measure = () => root.style.setProperty("--bar", `${getComputedStyle(header).position === "sticky" ? header.offsetHeight : 0}px`);
    new ResizeObserver(measure).observe(header);
    addEventListener("resize", measure);
    measure();
    // On wide screens the chapter stands still for a while before the page goes
    // on. One taller than the window shows its foot first (see --pin).
    this.frame = root.querySelector(".explorer");
    const pin = () => root.style.setProperty("--pin", `${Math.min(0, innerHeight - this.frame.offsetHeight)}px`);
    new ResizeObserver(pin).observe(this.frame);
    addEventListener("resize", pin);
    this.show("liver");
    pin();
  }

  build(organ, index, renderer) {
    const choose = button("", organ.name, () => this.pick(organ.id));
    const item = el("li");
    item.append(choose);
    this.list.append(item);

    const main = el("div", "part-main");
    const title = el("h3", "", organ.name);
    title.tabIndex = -1;
    main.append(title, el("p", "lead", organ.lead));
    if (organ.count) {
      const value = el("span");
      value.dataset.value = organ.count.id;
      renderer.bind(value);
      const big = el("p", "big");
      big.append(value);
      main.append(big, el("p", "label", organ.count.label));
    }
    const how = el("ol", "how");
    how.append(...organ.how.map((step) => el("li", "", step)));
    main.append(how);

    const more = el("div", "part-more");
    const facts = el("dl", "facts");
    for (const fact of organ.facts) {
      const row = el("div");
      row.append(el("dt", "", fact.value), el("dd", "", fact.text));
      facts.append(row);
    }
    const from = el("p", "from", "From ");
    sourcesOf(organ).forEach(({ name, url }, i) => {
      const link = el("a", "", name);
      link.href = url;
      from.append(i ? ", " : "", link);
    });
    const next = ORGANS[(index + 1) % ORGANS.length];
    more.append(facts, from, button("onward", `Next: ${next.name}`, () => {
      this.pick(next.id);
      this.pages.get(next.id).page.querySelector("h3").focus({ preventScroll: true });
    }));
    const page = el("div", "part-page");
    page.append(main, more);
    return { organ, index, page, choose };
  }

  open(on) {
    this.opener.setAttribute("aria-expanded", on);
    this.picker.classList.toggle("is-open", on);
  }

  show(id) {
    for (const [key, { page, choose }] of this.pages) {
      page.hidden = key !== id;
      choose.setAttribute("aria-pressed", key === id);
    }
    const { organ, index } = this.pages.get(id);
    this.index = index;
    this.opener.textContent = organ.name;
    this.onPick(organ);
  }

  step(by) {
    this.pick(ORGANS[(this.index + by + ORGANS.length) % ORGANS.length].id);
  }

  pick(id) {
    this.show(id);
    this.open(false);
    // Back to the top of the chapter if the reader had scrolled into it.
    if (this.frame.getBoundingClientRect().top < -4) this.root.scrollIntoView({ block: "start" });
  }
}
