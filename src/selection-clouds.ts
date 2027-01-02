// Adapt the active view and measured board to the opening arrangement.
import { roomAtOpening } from "./cloud-opening-room.ts";
import type { Member } from "./circle.ts";
import { rowsOf, type Line } from "./lines.ts";
import type { Measure, Screen } from "./open-sky.ts";
import type { Point } from "./point.ts";
import { arrange, type Arrangement } from "./star-arrangement.ts";

export function denseArrangement(
  id: string,
  members: readonly Member[],
  own: readonly Line[],
  old: ReadonlyMap<string, Point>,
  screen: Screen,
  measure: Measure,
  focusSides: () => readonly number[],
  degree: (id: string) => number,
): Arrangement | undefined {
  const byMember = new Map<string, Line[]>();
  for (const line of own) {
    if (line.source !== id && line.target !== id) continue;
    const other = line.source === id ? line.target : line.source;
    const lines = byMember.get(other) ?? [];
    lines.push(line);
    byMember.set(other, lines);
  }
  const measured = members.map((member) => {
    const lines = byMember.get(member.id) ?? [];
    return {
      ...member,
      rows: lines.filter((line) => line.value).flatMap(rowsOf),
      quotes: lines.flatMap((line) =>
        (line.target === id) === member.owner &&
        line.share !== null &&
        line.value?.includes("%") &&
        line.style !== "unproven" &&
        line.before !== "mindestens" &&
        !line.after?.includes("offen")
          ? [
              {
                basis: JSON.stringify([line.kind, line.before, line.after]),
                share: line.share,
              },
            ]
          : [],
      ),
    };
  });
  if (
    roomAtOpening(id, measured, own, old, screen, measure, focusSides, degree)
  )
    return;
  try {
    return arrange(measured, screen, measure, id);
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
