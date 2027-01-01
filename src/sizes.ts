// How large a symbol is and what it takes up together with its name. The sky,
// the net around a selection, the texts and the painted picture have to agree on
// that. It knows no institution, so nobody gets the data along with it.
import type { Row } from "./frame.ts";
import type { Measure } from "./open-sky.ts";
import type { Extent } from "./spread.ts";

/** From so many connections on, an institution is a hub. */
export const hubDegree = 8;
/** Growing beyond this size a star turns into a symbol, and here it is one. */
export const symbolFrom = 9;
export const symbolFull = 17;

/** The diameters of a symbol, and of that of the selection. */
export const symbolSizes = (narrow: boolean) =>
  narrow ? { small: 28, large: 40 } : { small: 34, large: 48 };

/** Half a symbol with the ring that the selection has around it. */
export function halfSymbol(chosen: boolean, narrow: boolean) {
  const { small, large } = symbolSizes(narrow);
  return chosen ? large / 2 + 4 : small / 2;
}

/** Reserved room for a tappable intermediate star of a compact way. */
export const wayPointRoom = 9;
/** Width of a step in the fully opened way. */
export const wayStrokeWidth = 1.6;
/** Minimum room between text and the edge of the picture. */
export const textScreenMargin = 2;

/** So much larger is the symbol of a hub. */
const extra = 6;
/** The diameter of a symbol where there is room for it. */
export const fullSize = (degree: number, small: number) =>
  degree >= hubDegree ? small + extra : small;

/** What a neighbor takes up with its name and figures under its symbol. */
export function roomUnder(
  id: string,
  rows: readonly Row[],
  measure: Measure,
  narrow: boolean,
): Extent {
  const { width, height } = measure.block(id, rows);
  const { small } = symbolSizes(narrow);
  return {
    half: Math.max(small / 2 + 1, width / 2),
    top: small / 2 + 1,
    bottom: small / 2 + 3 + height,
  };
}
