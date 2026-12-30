type Step = { id: string; from: string; to: string };
export type NetIdentity = { lineIds: string[]; memberIds: string[] };
export type WayIdentity = {
  source: string;
  target: string;
  expectedSteps: Step[];
};

/** A way identity is a sequence, not a set of stations or endpoint pairs. */
export function matchesSteps(actual: Step[], expected: Step[]) {
  return (
    actual.length === expected.length &&
    actual.every(
      (s, i) =>
        s.id === expected[i].id &&
        s.from === expected[i].from &&
        s.to === expected[i].to,
    )
  );
}

/** Compare sorted multisets without discarding duplicate lines. */
export function matchesNet(
  lineIds: string[],
  memberIds: string[],
  expected: NetIdentity,
) {
  const same = (actual: string[], wanted: string[]) =>
    actual.length === wanted.length &&
    [...actual].sort().every((id, i) => id === wanted[i]);
  return same(lineIds, expected.lineIds) && same(memberIds, expected.memberIds);
}
