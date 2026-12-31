import type { Point } from "../src/point.ts";
import { completeMapName } from "./selected-name.ts";

export type NetExpectation = {
  members: { id: string; name: string }[];
  lines: { id: string; quote?: string }[];
};
export type NetObservation = {
  pose: string;
  members: {
    id: string;
    painted: boolean;
    symbol: boolean;
    hit: boolean;
    at?: Point;
    name?: readonly string[];
  }[];
  lines: {
    id: string;
    painted: boolean;
    hit: boolean;
    at?: Point;
    quote?: string;
    hitBlockers?: string[];
  }[];
};

/** All actual permitted positions for a compound name and its rows are blocked. */
export const compoundShortage = (
  positions: readonly { by: readonly string[] }[],
) => positions.length > 0 && positions.every(({ by }) => by.length > 0);

/** Each exact detail has to be present in at least one real picture. */
export function reachability(
  expected: NetExpectation,
  pictures: readonly NetObservation[],
) {
  const first = pictures[0];
  const opening = [
    ...expected.members.flatMap(({ id }) =>
      first?.members.some((m) => m.id === id && m.painted && m.hit)
        ? []
        : ["station:" + id],
    ),
    ...expected.lines.flatMap(({ id }) => {
      const line = first?.lines.find((l) => l.id === id);
      if (!line?.painted) return ["line:" + id];
      // A visually represented line may lack an opening hit only where other
      // real targets consume the entire measured stroke. Empty hit space is
      // not a collision, nor is an unstable hit on the line itself.
      if (
        line.hit ||
        (line.hitBlockers?.length &&
          line.hitBlockers.every(
            (blocker) =>
              blocker !== "no target" &&
              blocker !== "unstable target" &&
              blocker !== "line:" + id,
          ))
      )
        return [];
      return ["opening hit lacks measured shortage:" + id];
    }),
  ];
  const pendingMembers = expected.members.flatMap(({ id, name }) =>
    pictures.some((p) =>
      p.members.some(
        (m) =>
          m.id === id &&
          m.painted &&
          m.symbol &&
          m.hit &&
          !!m.name &&
          completeMapName(m.name, name),
      ),
    )
      ? []
      : [id],
  );
  const pendingLines = expected.lines.flatMap(({ id, quote }) =>
    pictures.some((p) =>
      p.lines.some(
        (l) =>
          l.id === id &&
          l.painted &&
          l.hit &&
          (quote === undefined || quote === l.quote),
      ),
    )
      ? []
      : [id],
  );
  return { opening, pendingMembers, pendingLines };
}
