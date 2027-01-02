import { middleOf } from "./camera.ts";
import { ends } from "./frame.ts";
import { lanesOf, type Line } from "./lines.ts";
import { type Measure, type Screen } from "./open-sky.ts";
import { type Point, square } from "./point.ts";
import { halfSymbol, symbolSizes } from "./sizes.ts";
import type { CloudMember } from "./star-arrangement.ts";
import { placeTexts, type Want } from "./texts.ts";

/** Try the existing circle with the same measured label and symbol allocator
 * used by the map. Only actual visible detail counts as fitting. */
export function roomAtOpening(
  focus: string,
  members: readonly CloudMember[],
  own: readonly Line[],
  circle: ReadonlyMap<string, Point>,
  screen: Screen,
  measure: Measure,
  focusSides: () => readonly number[],
  degree: (id: string) => number,
) {
  const middle = middleOf(screen);
  const sizes = symbolSizes(screen.narrow);
  const positions = new Map([
    [focus, middle],
    ...[...circle].map(([id, p]): [string, Point] => [
      id,
      { x: p.x + middle.x, y: p.y + middle.y },
    ]),
  ]);
  const want = (
    id: string,
    rows: Want["rows"],
    sides: Want["sides"],
  ): Want => ({
    id,
    ...positions.get(id)!,
    degree: degree(id),
    role: id === focus ? "chosen" : "neighbor",
    alpha: 1,
    size: id === focus ? sizes.large : sizes.small,
    name: true,
    rows,
    sides,
  });
  const wants = [
    want(focus, [], focusSides()),
    ...[...members]
      .sort(
        (a, b) =>
          (b.share ?? -1) - (a.share ?? -1) ||
          degree(b.id) - degree(a.id) ||
          a.id.localeCompare(b.id),
      )
      .map(({ id, rows }) =>
        want(id, rows ?? [], neighborNameSides(circle.get(id)!, screen.narrow)),
      ),
  ];
  const lanes = lanesOf(own);
  const open = own
    .filter(
      ({ source, target }) => positions.has(source) && positions.has(target),
    )
    .map((line) => {
      const [from, to] = ends(line, { positions, lanes });
      return { line, from, to, own: true };
    });
  const placed = placeTexts(
    wants,
    {
      screen,
      zoom: 1,
      sparse: false,
      open,
      net: { way: false, figures: false },
    },
    { sides: new Map(), slots: new Map() },
    measure,
  );
  return wants.every((w) => {
    const { left, right, top, bottom } = square(
      w,
      halfSymbol(w.id === focus, screen.narrow),
    );
    return (
      left >= 0 &&
      right <= screen.width &&
      top >= 0 &&
      bottom <= screen.height - screen.foot &&
      placed.symbols.has(w.id) &&
      placed.labels.has(w.id)
    );
  });
}

/** Prefer a neighbor's outward side, leaving its connection to the focus free. */
export function neighborNameSides({ x, y }: Point, narrow: boolean) {
  const order =
    Math.abs(x) < (narrow ? 45 : 70)
      ? y < 0
        ? [3, 0, 1, 6, 7, 2]
        : [2, 0, 1, 4, 5, 3]
      : x > 0
        ? [0, 2, 3, 4, 6, 1, 5, 7]
        : [1, 2, 3, 5, 7, 0, 4, 6];
  return [...order, 8, 9, 10, 11, 12, 13, 14, 15];
}
