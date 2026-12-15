// app/controllers/ticker.js
//
// One timer for the whole page. It aligns to the next whole second of the
// wall clock and re-derives its delay every tick, so timer throttling,
// tab sleep, and clock adjustments can never accumulate error: the worst
// case is a late tick that immediately shows the correct values.
// When the tab is hidden the ticker stops entirely (zero CPU, zero
// battery) and fires once on return so the page is instantly correct.

export class Ticker {
  constructor(onTick) {
    this.onTick = onTick;
    this.timer = 0;
    this.running = false;
    this.boundVisibility = () => {
      if (document.hidden) this.pause();
      else this.resume();
    };
  }

  start() {
    if (this.running) return;
    this.running = true;
    document.addEventListener("visibilitychange", this.boundVisibility);
    this.onTick(Date.now());
    this.schedule();
  }

  schedule() {
    if (!this.running || document.hidden) return;
    const now = Date.now();
    const delay = 1000 - (now % 1000) + 5; // land just after the second flips
    this.timer = setTimeout(() => {
      this.onTick(Date.now());
      this.schedule();
    }, delay);
  }

  pause() {
    clearTimeout(this.timer);
  }

  resume() {
    if (!this.running) return;
    this.onTick(Date.now()); // catch up instantly, however long we slept
    this.schedule();
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    document.removeEventListener("visibilitychange", this.boundVisibility);
  }
}
