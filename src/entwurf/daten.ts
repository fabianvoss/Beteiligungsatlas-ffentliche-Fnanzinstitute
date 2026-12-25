// Was um eine Auswahl steht, in jeder der drei Ansichten, aus den vorhandenen
// Rechnungen.
import type { Graph, RelationshipKind } from "../atlas.ts";
import { sightNets, type SightNet } from "../holdings.tsx";
import { lineKind } from "../map.tsx";
import { atlas, percent, type Sight } from "../model.ts";
import type { Member } from "./formen.ts";

export type Line = {
  source: string;
  target: string;
  kind: RelationshipKind;
  style: "recorded" | "computed" | "unproven";
};
export type Surroundings = {
  members: Member[];
  lines: Line[];
  /** What stands under each name. */
  figures: Map<string, string>;
};

const isSavings = (name: string) => /sparkasse(?!n)/i.test(name);

/** Those of a sort stand together and can be bundled. */
function group({ short, kind, id }: Graph["institutions"][number]) {
  if (kind === "Kommune") {
    if (/^(Land)?[Kk]reis|kreis\b/.test(short)) return "Kreise";
    if (/^(Hanse)?[Ss]tadt|^Stadt/.test(short)) return "Städte";
    return "Weitere Kommunen";
  }
  if (kind === "Verband") {
    if (/^ZV|zweckverband/i.test(short + " " + id)) return "Zweckverbände";
    return "Verbände";
  }
  if (kind === "Bank") return isSavings(short) ? "Sparkassen" : "Banken";
  return {
    Versicherer: "Versicherer",
    Gesellschaft: "Gesellschaften",
    Land: "Länder",
    Stiftung: "Stiftungen",
    "Unselbstständige Einheit": "Unselbstständige Einheiten",
  }[kind];
}

export function sightsOf(id: string) {
  return sightNets(id, []);
}

/** The share as a number, to put the highest first. */
function amount(figure: string | undefined) {
  const match = figure?.match(/(\d+),(\d+) %/);
  return match ? Number(match[1] + "." + match[2]) : null;
}

export function surroundings(
  graph: Graph,
  focus: string,
  sight: Sight,
  calculated: SightNet | undefined,
): Surroundings {
  const byId = new Map(graph.institutions.map((n) => [n.id, n]));
  const figures = new Map<string, string>();
  const owners = new Map<string, boolean>();
  const lines: Line[] = [];
  if (sight !== "direct" && calculated) {
    for (const line of calculated.net.lines) {
      const owner = line.target === focus;
      const other = owner ? line.source : line.target;
      owners.set(other, owners.get(other) || owner);
      lines.push(line);
      const figure = [line.before && "mind.", line.value]
        .filter(Boolean)
        .join(" ");
      if (figure && (owner || !figures.has(other))) figures.set(other, figure);
    }
  } else
    for (const edge of graph.relationships) {
      if (edge.source !== focus && edge.target !== focus) continue;
      const owner = edge.target === focus;
      const other = owner ? edge.source : edge.target;
      owners.set(other, owners.get(other) || owner);
      lines.push({ ...edge, kind: lineKind(edge), style: "recorded" });
      const bp = edge.bp ?? edge.associationBp ?? null;
      if (bp !== null && (owner || !figures.has(other)))
        figures.set(other, percent(bp));
    }
  const members = [...owners].map(([id, owner]) => ({
    id,
    owner,
    share: amount(figures.get(id)),
    group: group(byId.get(id)!),
  }));
  return { members, lines, figures };
}

/** The invented institutions have no profile. */
export const known = (id: string) => !id.includes(" ");
export const fullName = (id: string) => {
  const { name, short } = atlas.profile(id);
  return name ?? short;
};
