import type { Graph, Institution } from "../src/atlas.ts";

/** A made-up net of these institutions and links. */
export function graph(
  ids: string[],
  links: [string, string][],
  kind: Institution["kind"] = "Bank",
): Graph {
  return {
    institutions: ids.map((id) => ({ id, short: id, kind })),
    relationships: links.map(([source, target]) => ({
      id: source + ">" + target,
      source,
      target,
      bp: null,
      kind: "Trägerschaft",
      kinds: ["Trägerschaft"],
    })),
  };
}

/** The same net with every list turned around. */
export const reversed = ({ institutions, relationships }: Graph): Graph => ({
  institutions: [...institutions].reverse(),
  relationships: [...relationships].reverse(),
});

/** For copies: they are no associations of their own, so nothing says so. */
export const plain = (graph: Graph): Graph => ({
  ...graph,
  relationships: graph.relationships.map((r) => ({
    ...r,
    bp: r.bp ?? r.associationBp ?? null,
  })),
});

/** The recorded net grown to this many institutions by copies of itself. */
export function grown(base: Graph, to: number): Graph {
  const institutions = [...base.institutions];
  const relationships = [...base.relationships];
  for (let copy = 1; institutions.length < to; copy++) {
    const named = (id: string) => id + " " + copy;
    const added = base.institutions.slice(0, to - institutions.length);
    const ids = new Set(added.map((n) => n.id));
    institutions.push(
      ...added.map((n) => ({ ...n, id: named(n.id), short: named(n.short) })),
    );
    base.relationships.forEach((r, i) => {
      if (!ids.has(r.source) || !ids.has(r.target)) return;
      relationships.push({
        ...r,
        id: named(r.id),
        source: named(r.source),
        // A few lead into the recorded net.
        target: i % 23 ? named(r.target) : r.target,
      });
    });
  }
  return { institutions, relationships };
}

/** Distinct stress sizes even once the recorded net exceeds the old fixtures. */
export function stressCount(length: number, floor: 1500 | 2000) {
  return Math.max(floor, Math.ceil(length * (floor === 1500 ? 1.25 : 1.5)));
}

/** The stress net really has the requested number of different institutions. */
export function stressGraph(base: Graph, floor: 1500 | 2000): Graph {
  const count = stressCount(base.institutions.length, floor);
  const net = grown(base, count);
  if (count <= base.institutions.length)
    throw Error("Stress stock did not grow");
  if (net.institutions.length !== count)
    throw Error("Wrong stress stock count");
  if (new Set(net.institutions.map(({ id }) => id)).size !== count)
    throw Error("Duplicate stress institution identities");
  return net;
}
