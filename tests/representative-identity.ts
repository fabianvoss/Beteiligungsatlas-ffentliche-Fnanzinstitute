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

/** Plan the intervening focus before splitting probes into browser tests. */
export function returnVisits(
  ids: string[],
  available: string[],
  direct: boolean,
) {
  const historical = direct
    ? new Map([
        ["svb", "svbw"],
        ["svbw", "svn"],
        ["svn", "svb"],
      ])
    : new Map<string, string>();
  const ordered = [
    ...[...historical.keys()].filter((id) => ids.includes(id)),
    ...ids.filter((id) => !historical.has(id)),
  ];
  return ordered.map((focus) => {
    const other =
      historical.get(focus) ??
      (ids.length > 1
        ? ids[(ids.indexOf(focus) + 1) % ids.length]
        : available.find((id) => id !== focus));
    if (!other || other === focus || !available.includes(other))
      throw Error("No distinct intervening focus for " + focus);
    return { focus, other };
  });
}
