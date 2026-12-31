import type { Point } from "../src/point.ts";
import { completeMapName } from "./selected-name.ts";
import type { NetExpectation, NetObservation } from "./net-reachability.ts";

export type CloudOpening = {
  members: { id: string; painted: boolean; exact: boolean; rounded: boolean }[];
  lines: {
    id: string;
    painted: boolean;
    residual: number;
    dash: number[];
    expectedDash: number[];
  }[];
};

// Every exact station and actual straight stroke must be physically present.
// Only their *detail controls* may defer until individually reachable near.
export function cloudOpeningErrors(
  expected: NetExpectation,
  opening: CloudOpening,
) {
  return [
    ...expected.members.flatMap(({ id }) => {
      const witnesses = opening.members.filter((p) => p.id === id);
      return witnesses.length === 1 &&
        witnesses[0].painted &&
        witnesses[0].exact &&
        witnesses[0].rounded
        ? []
        : ["station:" + id];
    }),
    ...expected.lines.flatMap(({ id }) => {
      const witnesses = opening.lines.filter((p) => p.id === id);
      const l = witnesses[0];
      return witnesses.length === 1 &&
        l.painted &&
        l.residual >= 1 &&
        l.dash.join(",") === l.expectedDash.join(",")
        ? []
        : ["line:" + id];
    }),
  ];
}

/** Collect only actual witnesses, one per exact identity; no simultaneous requirement. */
export function cloudWitnesses(expected: NetExpectation) {
  const members = new Map<
    string,
    { pose: string; at?: Point; name: readonly string[] }
  >();
  const lines = new Map<string, { pose: string; at: Point; quote?: string }>();
  const names = new Map(expected.members.map((m) => [m.id, m.name]));
  const quotes = new Map(expected.lines.map((l) => [l.id, l.quote]));
  return {
    add(
      o: NetObservation,
      stableLine: (id: string, at: Point) => Point | undefined,
    ) {
      for (const m of o.members) {
        const name = names.get(m.id);
        if (
          !members.has(m.id) &&
          name &&
          m.painted &&
          m.symbol &&
          m.hit &&
          m.name &&
          completeMapName(m.name, name)
        )
          members.set(m.id, { pose: o.pose, at: m.at, name: m.name });
      }
      for (const l of o.lines) {
        if (
          lines.has(l.id) ||
          !quotes.has(l.id) ||
          !l.painted ||
          !l.hit ||
          !l.at ||
          (quotes.get(l.id) !== undefined && quotes.get(l.id) !== l.quote)
        )
          continue;
        const at = stableLine(l.id, l.at);
        if (at) lines.set(l.id, { pose: o.pose, at, quote: l.quote });
      }
    },
    missing() {
      return {
        pendingMembers: expected.members
          .filter((m) => !members.has(m.id))
          .map((m) => m.id),
        pendingLines: expected.lines
          .filter((l) => !lines.has(l.id))
          .map((l) => l.id),
      };
    },
    evidence() {
      return { members: [...members], lines: [...lines] };
    },
  };
}
