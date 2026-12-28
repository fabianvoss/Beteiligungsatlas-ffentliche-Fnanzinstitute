// Who stands around a selection in each of the three views, and the steps of a
// way in it, taken from the recorded relationships or the finished calculations.
import type { Graph, Institution, RelationshipKind } from "./atlas.ts";
import type { Member, Sort } from "./circle.ts";
import type { TotalLine, TotalNet } from "./holdings.tsx";
import { associationLabel, atlas, percent, stepFigure } from "./model.ts";
import { basisKinds } from "./shares.ts";
import { lineKind } from "./symbols.ts";
import type { WayStep } from "./views.ts";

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
  /** Who, whom, how and how much. */
  name: string;
  /** The recorded relationship to open, otherwise the way. */
  recorded?: string;
  /** How high the share is, to put the highest first. */
  share: number | null;
};

function sortOf({ short, kind, type }: Institution): Sort {
  if (kind === "Kommune")
    return /^(Land)?[Kk]reis|kreis\b/.test(short)
      ? "Kreise"
      : /^(Hanse)?[Ss]tadt/.test(short)
        ? "Städte"
        : "Weitere Kommunen";
  if (kind === "Verband")
    return type === "Sparkassenzweckverband" ? "Zweckverbände" : "Verbände";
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
    const name = `${short.get(source)} → ${short.get(target)} · ${edge.kind}`;
    return {
      id,
      source,
      target,
      kind: lineKind(edge),
      style: "recorded",
      value,
      name: name + (value ? " · " + association + value : ""),
      recorded: id,
      share: bp === null ? null : bp / 100,
    };
  });
}

export function calculatedLines({ lines }: TotalNet): Line[] {
  return lines.map((line) => {
    const { source, target, kind, style, value, before, after, share } = line;
    return {
      id: "total " + source + " " + target,
      source,
      target,
      kind,
      style,
      value,
      before,
      after,
      name: line.title,
      recorded: line.recorded,
      share,
    };
  });
}

/** The steps of a way, each with the share it rests on. */
export const touches = ({ source, target }: Line, id: string) =>
  source === id || target === id;

export function stepLines(steps: WayStep[]): Line[] {
  return steps.map((step) => {
    const { from, to, id } = step;
    const relationship = atlas.relationship(id);
    // A step that is not proven is drawn as what it would rest on.
    const kind = step.share
      ? (lineKind(relationship) ?? basisKinds[atlas.profile(to).stakes.basis])
      : "Treuhand";
    const value = step.share ? stepFigure(step) : undefined;
    const association =
      value && relationship.bp === null && relationship.associationBp
        ? associationLabel(to) + " "
        : "";
    const [source, target] = [from, to].map((id) => atlas.profile(id).short);
    return {
      id: `step ${from} ${to}`,
      source: from,
      target: to,
      kind,
      style: "recorded",
      value,
      name:
        `${source} → ${target} · ${kind}` +
        (value ? " · " + association + value : ""),
      recorded: id,
      share: null,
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
