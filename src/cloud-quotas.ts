// An opening gives an exceptional share first claim on symbol room in its
// cloud. Each call compares one group on one side of the selection.
export type CloudQuote = Readonly<{ basis: string; share: number }>;

export function leadingMembers(
  members: readonly { id: string; quotes: readonly CloudQuote[] }[],
): ReadonlySet<string> {
  const bases = new Map<string, Map<string, number>>();
  for (const { id, quotes } of members)
    for (const { basis, share } of quotes) {
      const byMember = bases.get(basis) ?? new Map<string, number>();
      byMember.set(id, Math.max(byMember.get(id) ?? 0, share));
      bases.set(basis, byMember);
    }
  const leaders = new Set<string>();
  for (const shares of bases.values()) {
    const [first, second] = [...shares].sort((a, b) => b[1] - a[1]);
    // Two observed institutions are needed to establish an advantage. The
    // leader must have at least twice the next comparable disclosed share.
    if (second && first[1] > second[1] && first[1] >= 2 * second[1])
      leaders.add(first[0]);
  }
  return leaders;
}
