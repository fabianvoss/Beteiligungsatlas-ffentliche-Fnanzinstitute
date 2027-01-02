import type { Graph, Institution } from "./atlas.ts";

type Id = Institution["id"];
type Land = string;
type LandsOf = (id: Id) => readonly Land[];

export const groupNames = {
  Land: "Bund und Länder",
  Kommune: "Kommunen",
  Verband: "Verbände",
  Bank: "Banken",
  Versicherer: "Versicherer",
  Gesellschaft: "Gesellschaften",
};

export type Group = keyof typeof groupNames;
export type Choice = { groups: ReadonlySet<Group>; land?: Land };

const groupOf: Record<Institution["kind"], Group> = {
  Bund: "Land",
  Land: "Land",
  Kommune: "Kommune",
  Verband: "Verband",
  Bank: "Bank",
  Versicherer: "Versicherer",
  Gesellschaft: "Gesellschaft",
  Stiftung: "Gesellschaft",
  "Unselbstständige Einheit": "Gesellschaft",
};

export function highlight(
  graph: Graph,
  landsOf: LandsOf,
  choice: Choice,
): { chosen: ReadonlySet<Id>; near: ReadonlySet<Id> } | undefined {
  const { groups, land } = choice;
  if (!groups.size && land === undefined) return undefined;
  const chosen = new Set<Id>();
  const near = new Set<Id>();
  for (const { id, kind } of graph.institutions) {
    if (
      (!groups.size || groups.has(groupOf[kind])) &&
      (land === undefined || landsOf(id).includes(land))
    )
      chosen.add(id);
  }
  for (const { source, target } of graph.relationships) {
    if (chosen.has(source) && !chosen.has(target)) near.add(target);
    if (chosen.has(target) && !chosen.has(source)) near.add(source);
  }
  return { chosen, near };
}

export function counts(
  graph: Graph,
  landsOf: LandsOf,
  land?: Land,
): Record<Group, number> {
  const totals = {
    Land: 0,
    Kommune: 0,
    Verband: 0,
    Bank: 0,
    Versicherer: 0,
    Gesellschaft: 0,
  };
  for (const { id, kind } of graph.institutions) {
    if (land === undefined || landsOf(id).includes(land))
      totals[groupOf[kind]]++;
  }
  return totals;
}
