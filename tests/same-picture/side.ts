// What the comparison takes from one state of the code. It is bundled twice,
// once with the sources of the base and once with those of the working tree.
export { Picture } from "../../src/picture.ts";
export {
  calculatedLines,
  recordedLines,
  stepLines,
  touches,
} from "../../src/surroundings.ts";
import { sightNets as nets } from "../../src/holdings.tsx";
import * as seats from "../../src/seat-anchor.ts";
import type { SeatDirection } from "../../src/sky.ts";
// The same side adapter is bundled against an older source tree. Before
// #181 its mandatory second argument selected hidden relationship kinds.
// Always compare the unfiltered state; the current API ignores the old slot.
export const sightNets = (id: string) =>
  (nets as (id: string, hidden: string[]) => ReturnType<typeof nets>)(id, []);
export { atlas } from "../../src/model.ts";
// Older sources either lack the seat module or choose the direction in Picture.
export const seatDirection: SeatDirection | undefined = Reflect.get(
  seats,
  "seatDirection",
);
export { loadSprites } from "../../src/sprites.tsx";
