import type { Graph, Institution } from "./atlas.ts";

export const groupOf = {
  Bund: "Bund und Länder",
  Land: "Bund und Länder",
  Kommune: "Kommunen",
  Verband: "Verbände",
  Bank: "Banken",
  Versicherer: "Versicherer",
  Gesellschaft: "Gesellschaften",
  Stiftung: "Gesellschaften",
  "Unselbstständige Einheit": "Gesellschaften",
} as const satisfies Record<Institution["kind"], string>;

export type Group = (typeof groupOf)[Institution["kind"]];
export const groups: readonly Group[] = [
  "Bund und Länder",
  "Kommunen",
  "Verbände",
  "Banken",
  "Versicherer",
  "Gesellschaften",
];
export type Highlight = {
  chosen: ReadonlySet<string>;
  near: ReadonlySet<string>;
};
export type Choice = { groups: ReadonlySet<Group>; land?: string };
type LandsOf = (id: string) => readonly string[];

const inLand = (id: string, landsOf: LandsOf, land?: string) =>
  land === undefined || landsOf(id).includes(land);

/** Use the full graph so direct neighbors can cross the chosen Land. */
export function highlight(
  graph: Graph,
  landsOf: LandsOf,
  { groups, land }: Choice,
): Highlight | undefined {
  if (!groups.size && land === undefined) return;
  const chosen = new Set<string>();
  for (const { id, kind } of graph.institutions) {
    if (
      (!groups.size || groups.has(groupOf[kind])) &&
      inLand(id, landsOf, land)
    )
      chosen.add(id);
  }
  const near = new Set<string>();
  for (const { source, target } of graph.relationships) {
    const sourceChosen = chosen.has(source);
    const targetChosen = chosen.has(target);
    if (sourceChosen !== targetChosen) near.add(sourceChosen ? target : source);
  }
  return { chosen, near };
}

export function counts(
  graph: Graph,
  landsOf: LandsOf,
  land?: string,
): Record<Group, number> {
  const counts: Record<Group, number> = {
    "Bund und Länder": 0,
    Kommunen: 0,
    Verbände: 0,
    Banken: 0,
    Versicherer: 0,
    Gesellschaften: 0,
  };
  for (const { id, kind } of graph.institutions) {
    if (inLand(id, landsOf, land)) counts[groupOf[kind]]++;
  }
  return counts;
}
