import {
  relationshipKinds,
  type Graph,
  type RelationshipKind,
  type loadAtlas,
} from "./atlas.ts";
import type { Line } from "./lines.ts";
import { associationLabelOf, brief, percent } from "./share-figure.ts";
import { unsettled } from "./shares.ts";
import { sightNotes, type Sight } from "./sights.ts";
import type { NetView, ViewStake, WayStep } from "./views.ts";

type Atlas = ReturnType<typeof loadAtlas>;
type ShortName = (id: string) => string;

/** The kind that gives a recorded line its color: capital before all else. */
export const lineKind = ({ kinds }: { kinds: RelationshipKind[] }) =>
  kinds.includes("Kapitalbeteiligung")
    ? "Kapitalbeteiligung"
    : relationshipKinds.find((kind) => kinds.includes(kind))!;

/** The two views beside the direct net. */
export type Calculated = Exclude<Sight, "direct">;
const listing = new Intl.ListFormat("de");

/** The share between the focused institution and an owner or a holding. */
export type TotalLine = {
  source: string;
  target: string;
  /** Missing where a Trägerschaft can have no share. */
  value?: string;
  /** The same as a number in percent, null if open. */
  share: number | null;
  before?: string;
  after?: string;
  title: string;
  /** The recorded relationship, if there is nothing to calculate. */
  recorded?: string;
  /** The way from the source down to the target, unless no share is possible. */
  steps?: WayStep[];
  /** The calculation behind the figure. */
  stake?: ViewStake;
  /** What the share rests on. */
  kind: RelationshipKind;
  /** Solid if held directly, dashed as soon as others stand between, dotted if not proven. */
  style: "recorded" | "computed" | "unproven";
};
export type TotalNet = { lines: TotalLine[] };

function lineOf(
  short: ShortName,
  sight: Calculated,
  stake: ViewStake,
): TotalLine {
  const { source, target, indirect, elsewhere, via } = stake;
  const { least, value, bp, attributed } = brief(stake);
  const direct = stake.holders.includes(source);
  return {
    source,
    target,
    stake,
    steps: stake.steps,
    value,
    share: bp === null ? null : bp / 100,
    before: least ? "mindestens" : undefined,
    after: stake.unknownHolders
      ? "Halter nicht bekannt"
      : stake.openClassAllocation
        ? "Klassenzuordnung offen"
        : attributed
          ? "inkl. zugerechneter"
          : undefined,
    title:
      `${short(source)} → ${short(target)} · ` +
      (sight === "influence" ? "Einfluss " : "Gesamtanteil ") +
      (least ? "mindestens " : "") +
      value +
      (stake.unknownHolders
        ? " · Halter nicht bekannt"
        : attributed
          ? " inkl. zugerechneter Anteile"
          : "") +
      (stake.openClassAllocation ? " · Klassenzuordnung offen" : "") +
      (!indirect
        ? ", nur unmittelbar"
        : direct
          ? ", unmittelbar und mittelbar"
          : ", nur mittelbar") +
      (via.length ? `, über ${listing.format(via.map(short))}` : "") +
      (elsewhere.length
        ? `, ohne den Teil über ${listing.format(elsewhere.map(short))}`
        : ""),
    kind: stake.kind,
    style: indirect ? "computed" : stake.proven ? "recorded" : "unproven",
  };
}

function supportOf(
  short: ShortName,
  { id, source, target, open }: NetView["supported"][number],
): TotalLine {
  const kind = "Trägerschaft";
  return {
    source,
    target,
    value: open ? "offen" : undefined,
    share: null,
    title: `${short(source)} → ${short(target)} · ${kind}`,
    recorded: id,
    steps: open
      ? [{ from: source, to: target, share: unsettled, id }]
      : undefined,
    kind,
    style: "recorded",
  };
}

/** Two names appear together only where they fit into one line on a phone. */
function without(names: string[]) {
  const all = listing.format(names);
  const more = names.length - 1;
  return more > 1 || (more && all.length > 45)
    ? `Ohne ${names[0]} und ${more > 1 ? more : "eine"} weitere.`
    : `Ohne ${all}.`;
}

function hasAssociationContext(view: NetView) {
  return !!(
    view.unknownOwners ||
    view.nonDivisibleAttributed?.length ||
    view.reportedAggregates?.length ||
    view.skippedInfluenceAttributions?.length
  );
}

type SightNet = {
  net: TotalNet;
  /** What the figures mean and, if anyone, who is left out. */
  notes: string[];
  context?: NetView;
};
function sightNet(
  short: ShortName,
  sight: Calculated,
  view: NetView,
): SightNet {
  const { stakes, skipped, supported } = view;
  const lines = [
    ...stakes.map((s) => lineOf(short, sight, s)),
    ...supported.map((row) => supportOf(short, row)),
  ];
  const shown = new Set(
    lines.flatMap(({ source, target }) => [source, target]),
  );
  const omitted = [...new Set([...skipped.above, ...skipped.below])].filter(
    (id) => !shown.has(id),
  );
  const left = omitted.length ? without(omitted.map(short)) : "";
  return {
    notes: [...(left ? [left] : []), sightNotes[sight]],
    ...(hasAssociationContext(view) && { context: view }),
    net: {
      lines,
    },
  };
}

const recentViews = new WeakMap<
  Atlas,
  { id: string; views: Record<Calculated, NetView> | undefined }
>();

/** Reading another sight of the same focus reuses both calculations. */
function viewsOf(
  atlas: Atlas,
  id: string,
): Record<Calculated, NetView> | undefined {
  const recent = recentViews.get(atlas);
  if (recent?.id === id) return recent.views;
  const influence = atlas.influenceNet(id);
  const assets = atlas.assetsNet(id);
  const views =
    influence.differs ||
    assets.differs ||
    hasAssociationContext(influence) ||
    hasAssociationContext(assets)
      ? { influence, assets }
      : undefined;
  recentViews.set(atlas, { id, views });
  return views;
}

export function recordedLinesOf(graph: Graph, label: ShortName): Line[] {
  const short = new Map(graph.institutions.map((n) => [n.id, n.short]));
  return graph.relationships.map((edge) => {
    const { id, source, target } = edge;
    const bp = edge.bp ?? edge.associationBp ?? null;
    const value = bp === null ? undefined : percent(bp);
    const association =
      edge.bp === null && bp !== null ? label(target) + " " : "";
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
      opensWay: !!line.steps,
      share,
    };
  });
}

export type Entry = {
  /** The other institution, with the original direction retained beside it. */
  id: string;
  source: string;
  target: string;
  figure: string;
  /** In percent, null if no numerical share is known. */
  share: number | null;
  /** The portion represented by a Verband for unknown holders, in percent. */
  unknown?: number;
  kind: RelationshipKind;
  line: "durchgezogen" | "gestrichelt" | "gepunktet";
  opens: { relationship: string } | { stake: ViewStake };
};

type FocusedNet = {
  owners: Entry[];
  members: Entry[];
  holdings: Entry[];
  /** Relationships that neither establish ownership nor list a member. */
  other: Entry[];
  lines: Line[];
  notes: string[];
  calculated?: TotalNet;
  context?: NetView;
};

const strokes = {
  recorded: "durchgezogen",
  computed: "gestrichelt",
  unproven: "gepunktet",
} as const;

const recordedByAtlas = new WeakMap<
  Atlas,
  { lines: Line[]; byInstitution: Map<string, Line[]> }
>();

function recordedNet(atlas: Atlas) {
  const cached = recordedByAtlas.get(atlas);
  if (cached) return cached;
  const lines = recordedLinesOf(atlas.graph, (id) =>
    associationLabelOf(atlas.profile(id)),
  );
  const byInstitution = new Map<string, Line[]>();
  for (const line of lines) {
    for (const id of new Set([line.source, line.target])) {
      const connected = byInstitution.get(id);
      if (connected) connected.push(line);
      else byInstitution.set(id, [line]);
    }
  }
  const net = { lines, byInstitution };
  recordedByAtlas.set(atlas, net);
  return net;
}

/** The recorded lines also drawn outside the selected institution. */
export function recordedNetLines(atlas: Atlas): Line[] {
  return recordedNet(atlas).lines;
}

function listOf(
  atlas: Atlas,
  id: string,
  lines: Line[],
  calculated?: TotalNet,
): Pick<FocusedNet, "owners" | "members" | "holdings" | "other"> {
  const lists = {
    owners: [] as Entry[],
    members: [] as Entry[],
    holdings: [] as Entry[],
    other: [] as Entry[],
  };
  for (const [index, line] of lines.entries()) {
    const { source, target, recorded, share, kind } = line;
    const incoming = target === id;
    const stake = calculated?.lines[index]?.stake;
    const residual = stake?.unknownHolders;
    const kinds = recorded ? atlas.relationship(recorded).kinds : [kind];
    const entry: Entry = {
      id: incoming ? source : target,
      source,
      target,
      figure:
        [line.before, line.value, line.after].filter(Boolean).join(" ") ||
        (kinds.includes("Kapitalbeteiligung") ? "offen" : kind),
      share,
      ...(residual?.state === "berechnet" && { unknown: residual.bp / 100 }),
      kind,
      line: strokes[line.style],
      opens: stake ? { stake } : { relationship: recorded! },
    };
    if (
      stake ||
      kinds.includes("Kapitalbeteiligung") ||
      kinds.includes("Trägerschaft") ||
      (kinds.includes("Mitgliedschaft") && share !== null)
    ) {
      lists[incoming ? "owners" : "holdings"].push(entry);
    } else if (incoming && kinds.includes("Mitgliedschaft")) {
      lists.members.push(entry);
    } else {
      lists.other.push(entry);
    }
  }
  return lists;
}

/**
 * The lines around an institution, in map order, with the same relationships
 * grouped for the sheet. When neither calculated view changes the net the map
 * keeps its recorded lines. The sheet can read the immediate members from
 * netOf(atlas, id, "direct") and count them separately in a calculated view.
 */
export function netOf(atlas: Atlas, id: string, sight: Sight): FocusedNet {
  const view = sight === "direct" ? undefined : viewsOf(atlas, id)?.[sight];
  const shown =
    view && sight !== "direct"
      ? sightNet((who) => atlas.profile(who).short, sight, view)
      : undefined;
  const lines = shown
    ? calculatedLines(shown.net)
    : (recordedNet(atlas).byInstitution.get(id) ?? []);
  return {
    ...listOf(atlas, id, lines, shown?.net),
    lines,
    notes: shown?.notes ?? [],
    ...(shown && { calculated: shown.net, context: shown.context }),
  };
}
