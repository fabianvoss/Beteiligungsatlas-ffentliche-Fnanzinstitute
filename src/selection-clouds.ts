// Adapt the selection's existing measured circle to the star-cloud layout.
// Eligibility is demonstrated by the old geometry, not a member-count cut-off.
import type { Member } from "./circle.ts";
import type { Row } from "./frame.ts";
import { nameWidth } from "./lettering.ts";
import { rowsOf, type Line } from "./lines.ts";
import type { Measure, Screen } from "./open-sky.ts";
import type { Point } from "./point.ts";
import { symbolSizes } from "./sizes.ts";
import { arrange, type Arrangement } from "./star-arrangement.ts";

export function denseArrangement(
  id: string,
  members: readonly Member[],
  own: readonly Line[],
  old: ReadonlyMap<string, Point>,
  screen: Screen,
  measure: Measure,
  oldNearExhausted: () => boolean,
): Arrangement | undefined {
  const diameter = symbolSizes(screen.narrow).small;
  const points = [...old.values()];
  // The old layout cannot show every symbol if two centers are closer than
  // the existing place giver's own-symbol separation requirement.
  let gap = Infinity;
  for (let i = 0; i < points.length; i++)
    for (let j = 0; j < i; j++)
      gap = Math.min(
        gap,
        Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y),
      );
  if (gap >= diameter + 2) return;
  const rows = new Map<string, Row[]>();
  for (const line of own) {
    if (!line.value) continue;
    const other = line.source === id ? line.target : line.source;
    rows.set(other, [...(rows.get(other) ?? []), ...rowsOf(line)]);
  }
  const measured = members.map((m) => ({ ...m, rows: rows.get(m.id) ?? [] }));
  // The old ring can locally be crowded at smaller, still navigable nets.
  // Switch only when the minimum measured label and symbol areas cannot fit
  // the entire opening as well. This preserves existing local name repairs.
  // A symbol and its name occupy independent, non-overlapping Board boxes.
  const minimumArea = measured.reduce((sum, m) => {
    const areas = [72, nameWidth, 130, 150].map((wrap) => {
      const { width, height } = measure.block(m.id, m.rows, wrap);
      return width * height;
    });
    return sum + diameter * diameter + Math.min(...areas);
  }, diameter * diameter);
  // The old near-limit check is for circles whose opening symbols only
  // overlap at their edges. A full-third overlap is a shortage on this
  // side of the selection, even if summed label areas fit the board.
  // The measured arrangement still has to omit a name before it switches.
  const crowdedSymbols = gap < (2 * diameter) / 3;
  if (
    !crowdedSymbols &&
    (minimumArea <= screen.width * (screen.height - screen.foot) ||
      !oldNearExhausted())
  )
    return;
  try {
    const plan = arrange(
      measured,
      screen,
      measure,
      screen.narrow ? id : undefined,
    );
    if (plan.clouds.length) return plan;
  } catch (reason) {
    // At an exceptional tiny size the old opening remains available. Do not
    // disguise an invalid input or any other programming error as crowding.
    if (
      !(reason instanceof Error) ||
      reason.message !== "Sternwolken passen nicht in den verfügbaren Raum"
    )
      throw reason;
  }
}
