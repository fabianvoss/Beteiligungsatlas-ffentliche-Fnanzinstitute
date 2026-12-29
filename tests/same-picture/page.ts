// Runs in the browser: plays a scenario with both states of the map, step by
// step beside each other, until they differ.
import type { Sprites } from "../../src/sprites.tsx";
import { difference, type Difference } from "./difference.ts";
import { readablePaths } from "./recording.ts";
import { play, type Unit } from "./scenarios.ts";
import { Stage, type State } from "./stage.ts";

declare global {
  interface Window {
    base: State;
    branch: State;
    sprites: Sprites[];
    prepare: () => Promise<void>;
    compare: (unit: Unit) => Outcome;
  }
}
export type Outcome = {
  steps: number;
  pictures: number;
  /** The first step after which they differ, and in what. */
  found?: Difference & { step: string };
};

window.prepare = async () => {
  await document.fonts.load("500 12px Plex");
  await document.fonts.load("400 11px Plex");
  const sides = [window.base, window.branch];
  window.sprites = await Promise.all(sides.map((side) => side.loadSprites()));
  readablePaths();
};

window.compare = (unit) => {
  const stages = [window.base, window.branch].map(
    (side, i) => new Stage(side, window.sprites[i], unit.setting),
  );
  const [base, branch] = stages.map((stage) => {
    const steps = play(stage, unit);
    /** The next step and all that comes of it, if there is one. */
    return () => {
      stage.enter();
      const { value } = steps.next();
      return value && { step: value[0], entries: stage.play(value) };
    };
  });
  const outcome: Outcome = { steps: 0, pictures: 0 };
  for (;;) {
    const [was, is] = [base(), branch()];
    if (!was && !is) break;
    const step = (was ?? is)!.step;
    outcome.steps++;
    outcome.pictures += (was?.entries ?? []).filter(
      (entry) => entry.kind === "Bild",
    ).length;
    const found =
      was?.step === is?.step
        ? difference(was!.entries, is!.entries, stages[0].who)
        : {
            entry: "Ablauf",
            first: [`danach statt „${was?.step}“: „${is?.step}“`],
          };
    if (found) {
      outcome.found = { ...found, step };
      break;
    }
  }
  for (const { picture } of stages) picture.destroy();
  return outcome;
};
