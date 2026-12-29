// A clock of its own for the map: time passes from picture to picture, and only
// when asked to.
type Act = (now: number) => void;

export class Clock {
  private now = 0;
  private last = 0;
  private frames = new Map<number, Act>();
  private timers = new Map<number, Act>();
  private pace: number;
  /** After each picture. */
  private drawn: () => void;

  constructor(pace: number, drawn: () => void) {
    this.pace = pace;
    this.drawn = drawn;
  }
  /** Takes over the clock of the page. */
  run() {
    const { frames, timers } = this;
    const add = (to: Map<number, Act>) => (act: unknown) => {
      to.set(++this.last, act as Act);
      return this.last;
    };
    Object.assign(window, {
      requestAnimationFrame: add(frames),
      cancelAnimationFrame: (id: number) => frames.delete(id),
      setTimeout: add(timers),
      clearTimeout: (id: number) => timers.delete(id),
    });
    window.performance.now = () => this.now;
  }
  /** Lets so many pictures pass, or all until nothing moves any more. */
  pass(pictures = Infinity) {
    for (let i = 0; i < pictures; i++) {
      // The map comes to rest once no other picture is asked for.
      const due = this.frames.size ? this.frames : this.timers;
      if (!due.size) return;
      if (i > 5000) throw Error("Die Karte kommt nicht zur Ruhe.");
      const acts = [...due.values()];
      due.clear();
      if (due === this.frames) this.now += this.pace;
      for (const act of acts) act(this.now);
      if (due === this.frames) this.drawn();
    }
  }
}
