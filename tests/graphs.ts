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

/**
 * The greatest permitted zoom preserves the square-root limit for small stocks.
 * Actual Canvas measurements (#157) rise across the arrival of Baden-Württemberg
 * and peak at 95.612 at 2,129 institutions; later measured growth stays below it.
 * Interpolate to the peak rounded up to the next fivefold zoom (100), then keep
 * that measured envelope until the original square-root limit overtakes it.
 * The measurement series and unchanged completeness checks are documented in
 * docs/wiki/dichte-netze.md.
 */
export function closeUpZoomLimit(count: number) {
  const baseline = 1.65 * Math.sqrt(count);
  if (count <= 2000) return baseline;
  const start = 1.65 * Math.sqrt(2000);
  const dense = start + (100 - start) * Math.min(1, (count - 2000) / 129);
  return Math.max(baseline, dense);
}
