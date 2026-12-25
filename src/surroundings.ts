// Who stands around a selection in each of the three views, taken from the
// recorded relationships or the finished calculations.
import type { Graph, Institution, RelationshipKind } from "./atlas.ts";
import type { Member, Sort } from "./circle.ts";
import type { TotalLine, TotalNet } from "./holdings.tsx";
import { associationLabel, percent } from "./model.ts";
import { lineKind } from "./symbols.ts";

/** A line between two institutions, with all it says and opens. */
export type Line = {
  id: string;
  source: string;
  target: string;
  kind: RelationshipKind;
  style: TotalLine["style"];
  /** The figure, and what stands before and after it. */
  value?: string;
  before?: string;
  after?: string;
  /** Who, whom and how, without the figure where it stands beside it. */
  title: string;
  /** The same with the figure. */
  name: string;
  /** The recorded relationship to open, otherwise the way. */
  recorded?: string;
  /** How high the share is, to put the highest first. */
  share: number | null;
};

function sortOf({ short, kind, id }: Institution): Sort {
  if (kind === "Kommune")
    return /^(Land)?[Kk]reis|kreis\b/.test(short)
      ? "Kreise"
      : /^(Hanse)?[Ss]tadt/.test(short)
        ? "Städte"
        : "Weitere Kommunen";
  if (kind === "Verband")
    return /^ZV|zweckverband/i.test(short + " " + id)
      ? "Zweckverbände"
      : "Verbände";
  if (kind === "Bank")
    return /sparkasse(?!n)/i.test(short) ? "Sparkassen" : "Banken";
  return (
    {
      Versicherer: "Versicherer",
      Gesellschaft: "Gesellschaften",
      Land: "Länder",
      Stiftung: "Stiftungen",
      "Unselbstständige Einheit": "Unselbstständige Einheiten",
    } as const
  )[kind];
}

export function recordedLines(graph: Graph): Line[] {
  const short = new Map(graph.institutions.map((n) => [n.id, n.short]));
  return graph.relationships.map((edge) => {
    const { id, source, target } = edge;
    const bp = edge.bp ?? edge.associationBp ?? null;
    const value = bp === null ? undefined : percent(bp);
    const association =
      edge.bp === null && bp !== null ? associationLabel(target) + " " : "";
    const title = `${short.get(source)} → ${short.get(target)} · ${edge.kind}`;
    return {
      id,
      source,
      target,
      kind: lineKind(edge),
      style: "recorded",
      value,
      title,
      name: title + (value ? " · " + association + value : ""),
      recorded: id,
      share: bp === null ? null : bp / 100,
    };
  });
}

export function calculatedLines({ lines }: TotalNet): Line[] {
  return lines.map((line) => {
    const { source, target, kind, style, value, before, after } = line;
    const figure = value?.match(/([\d.]+)(?:,(\d+))? %/);
    return {
      id: "total " + source + " " + target,
      source,
      target,
      kind,
      style,
      value,
      before,
      after,
      title: line.title,
      name: line.title,
      recorded: line.recorded,
      share: figure
        ? Number(figure[1].replaceAll(".", "") + "." + (figure[2] ?? 0))
        : null,
    };
  });
}

/** Owners and holdings of an institution, by the lines that lead to it. */
export function membersOf(
  graph: Graph,
  focus: string,
  lines: Line[],
): Member[] {
  const found = new Map<string, { owner: boolean; share: number | null }>();
  for (const { source, target, share } of lines) {
    if (source !== focus && target !== focus) continue;
    const owner = target === focus;
    const other = owner ? source : target;
    const known = found.get(other);
    found.set(other, {
      owner: owner || !!known?.owner,
      share: Math.max(share ?? -1, known?.share ?? -1),
    });
  }
  return graph.institutions.flatMap((n) => {
    const member = found.get(n.id);
    return member
      ? [
          {
            id: n.id,
            name: n.short,
            sort: sortOf(n),
            owner: member.owner,
            share: member.share === -1 ? null : member.share,
          },
        ]
      : [];
  });
}
