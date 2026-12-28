// Groups from the connections alone: who is linked more closely among
// themselves than with the rest belongs together (modularity). The order is
// fixed, so the same data always yields the same groups.
type Weights = Map<number, number>;

/** One level of moving nodes to the group of a neighbor while that gains. */
function move(links: Weights[], weight: number[]) {
  const group = links.map((_, i) => i);
  const total = [...weight];
  const all = weight.reduce((a, b) => a + b, 0) || 1;
  const order = links
    .map((_, i) => i)
    .sort((a, b) => weight[b] - weight[a] || a - b);
  for (let round = 0, moved = true; moved && round < 12; round++) {
    moved = false;
    for (const i of order) {
      const to = new Map<number, number>();
      for (const [j, w] of links[i])
        if (j !== i) to.set(group[j], (to.get(group[j]) ?? 0) + w);
      const old = group[i];
      total[old] -= weight[i];
      const gain = (g: number) =>
        (to.get(g) ?? 0) - (total[g] * weight[i]) / all;
      let best = old;
      for (const g of [...to.keys()].sort((a, b) => a - b))
        if (gain(g) > gain(best) + 1e-9) best = g;
      total[best] += weight[i];
      group[i] = best;
      if (best !== old) moved = true;
    }
  }
  return group;
}

/** The group of each id, as a number. */
export function groups(ids: string[], pairs: [string, string][]) {
  const index = new Map(ids.map((id, i) => [id, i]));
  let links: Weights[] = ids.map(() => new Map());
  let weight = ids.map(() => 0);
  for (const [a, b] of pairs) {
    const i = index.get(a)!,
      j = index.get(b)!;
    links[i].set(j, (links[i].get(j) ?? 0) + 1);
    links[j].set(i, (links[j].get(i) ?? 0) + 1);
    weight[i]++;
    weight[j]++;
  }
  let member = ids.map((_, i) => i);
  for (let level = 0; level < 3; level++) {
    const group = move(links, weight);
    const numbers = new Map<number, number>();
    for (const g of group) if (!numbers.has(g)) numbers.set(g, numbers.size);
    if (numbers.size === links.length) break;
    member = member.map((node) => numbers.get(group[node])!);
    const next: Weights[] = Array.from(
      { length: numbers.size },
      () => new Map(),
    );
    const sum = new Array<number>(numbers.size).fill(0);
    links.forEach((list, i) => {
      const a = numbers.get(group[i])!;
      sum[a] += weight[i];
      for (const [j, w] of list) {
        const b = numbers.get(group[j])!;
        next[a].set(b, (next[a].get(b) ?? 0) + w);
      }
    });
    links = next;
    weight = sum;
  }
  return new Map(ids.map((id, i) => [id, member[i]]));
}
