// Runs in the browser: plays a scenario with both states of the map, step by
// step beside each other, until they differ.
import type { Sprites } from "../../src/sprites.tsx";
import { difference, type Difference } from "./difference.ts";
import {
  apartFromNames,
  changesOf,
  instead,
  namesOf,
  standing,
  type Change,
} from "./names.ts";
import { readablePaths } from "./recording.ts";
import { play, type Unit } from "./scenarios.ts";
import { Stage, type State } from "./stage.ts";

declare global {
  interface Window {
    base: State;
    branch: State;
    sprites: Sprites[];
    prepare: () => Promise<void>;
    compare: (unit: Unit, names: boolean) => Outcome;
  }
}
export type Outcome = {
  steps: number;
  pictures: number;
  /** The first step after which they differ, and in what. */
  found?: Difference & { step: string };
  /**
   * The step where a zoom began on a name that only one state has, so that it
   * holds on to another institution. From there on they show different places.
   */
  held?: string;
  /** Where only names may differ: how many there were, and what is different. */
  names: number;
  changes: Change[];
};

window.prepare = async () => {
  await document.fonts.load("500 12px Plex");
  await document.fonts.load("400 11px Plex");
  const sides = [window.base, window.branch];
  window.sprites = await Promise.all(sides.map((side) => side.loadSprites()));
  readablePaths();
};

window.compare = (unit, names) => {
  const stages = [window.base, window.branch].map(
    (side, i) => new Stage(side, window.sprites[i], unit.setting),
  );
  const [base, branch] = stages.map((stage) => {
    const steps = play(stage, unit);
    /** The next step and all that comes of it, if there is one. */
    return () => {
      stage.enter();
      const { value } = steps.next();
      if (!value) return;
      const entries = stage.play(value);
      // Stopped on the way, names are still fading.
      const rested = entries.some(({ kind }) => kind === "Szene");
      return {
        step: value[0],
        pictures: entries.filter(({ kind }) => kind === "Bild").length,
        entries: names ? apartFromNames(entries) : entries,
        names: names && rested ? namesOf(stage) : undefined,
      };
    };
  });
  const outcome: Outcome = {
    steps: 0,
    pictures: 0,
    names: 0,
    changes: [],
  };
  for (;;) {
    const [was, is] = [base(), branch()];
    if (!was && !is) break;
    const step = (was ?? is)!.step;
    outcome.steps++;
    outcome.pictures += was?.pictures ?? 0;
    const found =
      was?.step === is?.step
        ? difference(was!.entries, is!.entries, stages[0].who)
        : {
            entry: "Ablauf",
            first: [`danach statt „${was?.step}“: „${is?.step}“`],
          };
    const [one, other] = stages.map(({ meant }) => meant.join());
    if (found && names && one !== other) {
      // It holds what is under the finger, and that was on a name.
      outcome.held = step;
      break;
    }
    if (found) {
      outcome.found = { ...found, step };
      break;
    }
    if (!was?.names || !is?.names) continue;
    const [before, after] = standing(stages);
    const moved = difference(before, after, stages[0].who);
    if (moved) {
      outcome.found = { ...moved, step };
      break;
    }
    outcome.names += was.names.size;
    const who = (id: string) => stages[0].who({ id })!;
    outcome.changes.push(
      ...changesOf(was.names, is.names, who, step, (id, box) => {
        const { symbol, there } = instead(stages[1], id, box!);
        const others = there.map(who).join(", ") || "niemand";
        return `, jetzt ${symbol ? "Zeichen" : "Stern"}, dort jetzt: ${others}`;
      }),
    );
  }
  for (const { picture } of stages) picture.destroy();
  return outcome;
};
