import type {
  Connection,
  Evidence,
  SourceConflict,
  RelationshipKind,
  loadAtlas,
} from "./atlas.ts";
import { associationFigure, brief, euro, percent } from "./share-figure.ts";
import type { Calculated } from "./net-of.ts";
import type { ViewStake } from "./views.ts";

type Atlas = ReturnType<typeof loadAtlas>;

export type SourceGroup = {
  label: string;
  items: Evidence;
  conflict?: SourceConflict;
};

export type Sourced = { evidence: Evidence; conflict?: SourceConflict };

export function relationshipSources(atlas: Atlas, row: Connection) {
  const target = atlas.profile(row.target);
  const fields: [string, Sourced | undefined][] = [
    ...row.roles.map((role): [string, Sourced] => [
      role.value ?? "Beziehungsart",
      role,
    ]),
    ["Kapitalbeteiligung", row.capitalParticipation],
    ["Kapitalbetrag", row.capital],
    ["Kapitalquote", row.quote],
    ["Umfang der Quote", row.combined],
    ["Verbandsanteil", row.associationShare],
    ["Stimmenmehrheit", row.noVotingMajority],
    ["Einordnung", row.note],
  ];
  if (row.capital || row.quote || row.capitalParticipation) {
    fields.push(
      ["Bezugsgröße", target.capitalBasis],
      [target.structure.basisLabel, target.capital],
    );
  }
  for (const { id, share } of row.classShares ?? []) {
    const name =
      target.capitalClasses?.find((one) => one.id === id)?.name ?? id;
    fields.push([name, share]);
  }
  for (const { onward, shares } of row.classAllocations ?? []) {
    const via = onward.map(
      (id) => atlas.profile(atlas.relationship(id).target).short,
    );
    fields.push([["Zuordnung zu Kapitalklassen", ...via].join(" · "), shares]);
  }
  fields.push(["Weitere Nachweise", { evidence: row.context }]);
  const name = atlas.profile(row.source).short + " → " + target.short;
  return fields.map(([label, fact]): [string, Sourced | undefined] => [
    name + " · " + label,
    fact,
  ]);
}

export type ConnectionSelection =
  | { kind: "relationship"; id: string; offerCapitalCalculation?: true }
  | { kind: "share"; source: string; target: string }
  | { kind: "way"; sight: Calculated; stake: ViewStake };

/** Whether this member belongs to a documented but incomplete share allocation. */
export function openAssociationShare(atlas: Atlas, row: Connection) {
  return (
    row.associationBp === null &&
    (atlas.profile(row.target).association?.rows.includes(row) ?? false)
  );
}

/** Wording for a published figure whose scope differs from direct ownership. */
export function reportedQuote(atlas: Atlas, row: Connection) {
  if (!row.combined) return;
  const report = atlas.unallocatedReport?.(row.id);
  if (report?.kind === "reported-indirect")
    return "mittelbar gemeldet, unmittelbarer Halter unbekannt";
  if (report?.kind === "reported-trust")
    return "treuhänderisch gemeldet, wirtschaftlicher Halter unbekannt";
  return row.combined.value === "zugerechnete Anteile"
    ? "veröffentlichte Gesamtquote mit zugerechneten Anteilen"
    : "Umfang der veröffentlichten Quote ungeklärt";
}

type Roles = Pick<Connection, "kinds" | "bp" | "associationBp"> & {
  soleHolder?: boolean;
  capitalOpen?: boolean;
  reportedQuote?: string;
};

/** The source and target are in the same direction as the recorded relationship. */
export function relationshipSentence(
  source: string,
  target: string,
  row: Roles,
) {
  const role: Record<RelationshipKind, string> = {
    Trägerschaft: `${source} ist ${row.soleHolder ? "alleiniger " : ""}Träger von ${target}`,
    Mitgliedschaft: `${source} ist ${row.associationBp === null ? "" : `mit einem Verbandsanteil von ${percent(row.associationBp)} `}Mitglied bei ${target}`,
    Zentralbankfunktion: `${source} übernimmt die Zentralbankfunktion für ${target}`,
    "Organisatorische Zuordnung": `${target} gehört organisatorisch zu ${source}`,
    Treuhand: `${target} handelt treuhänderisch für ${source}`,
    Komplementärstellung: `${source} hat die Komplementärstellung bei ${target}`,
    Kapitalbeteiligung:
      row.bp === null
        ? `${source} ist mit offenem Anteil am Kapital von ${target} beteiligt`
        : row.reportedQuote
          ? `Für ${source} sind an ${target} ${percent(row.bp)} ausgewiesen (${row.reportedQuote})`
          : `${source} hält ${percent(row.bp)} am Kapital von ${target}`,
  };
  const statements = row.kinds.map((kind) => role[kind]);
  if (row.capitalOpen && !row.kinds.includes("Kapitalbeteiligung")) {
    const capital = statements.length ? "die" : "Die";
    statements.push(
      `${capital} Kapitalbeteiligung von ${source} an ${target} ist offen`,
    );
  }
  if (!statements.length)
    return `Die Beziehung von ${source} zu ${target} ist offen.`;
  return new Intl.ListFormat("de").format(statements) + ".";
}

export function connection(atlas: Atlas, selection: ConnectionSelection) {
  const direct =
    selection.kind === "relationship"
      ? atlas.relationship(selection.id)
      : undefined;
  const { source, target } =
    selection.kind === "way"
      ? selection.stake
      : selection.kind === "share"
        ? selection
        : direct!;
  const from = atlas.profile(source).short;
  const to = atlas.profile(target).short;

  if (direct) {
    const groups = sourcesOf(atlas, [direct]);
    const association = direct.associationShare && direct.bp === null;
    const inputs = association
      ? [direct.associationShare]
      : [
          direct.quote,
          direct.capital,
          ...(direct.classShares ?? []).map(({ share }) => share),
          direct.capitalParticipation,
        ];
    const first = inputs.find((input) => input?.evidence.length)?.evidence[0];
    return {
      source,
      target,
      sentence: relationshipSentence(from, to, {
        ...direct,
        reportedQuote: reportedQuote(atlas, direct),
        capitalOpen: !!(
          direct.capital ||
          direct.quote ||
          direct.capitalParticipation
        ),
      }),
      value: openAssociationShare(atlas, direct)
        ? "Verbandsanteil offen"
        : association
          ? associationFigure(direct)
          : undefined,
      bp: direct.bp ?? direct.associationBp,
      amount: direct.cents === null ? undefined : euro(direct.cents),
      groups,
      primary: groups.find(({ items }) => first && items.includes(first)),
    };
  }
  const calculation =
    selection.kind === "way"
      ? selection.stake
      : atlas.capitalShare(source, target);
  const { bp, least, value, attributed } = brief(calculation);
  const figure =
    (least ? "mindestens " : "") +
    value +
    (attributed ? " einschließlich zugerechneter Anteile" : "");
  const ids =
    selection.kind === "way"
      ? selection.stake.steps.map(({ id }) => id)
      : "paths" in calculation
        ? calculation.paths.flatMap(({ steps }) => steps.map(({ id }) => id))
        : [];
  const rows = [...new Set(ids)].map(atlas.relationship);
  const groups = sourcesOf(atlas, rows);
  const recorded = rows.length === 1 ? rows[0] : undefined;
  const amount =
    !least &&
    !calculation.attributed &&
    bp !== null &&
    recorded?.source === source &&
    recorded.target === target &&
    recorded.bp === bp &&
    recorded.cents !== null
      ? euro(recorded.cents)
      : undefined;
  const influence = selection.kind === "way" && selection.sight === "influence";
  const sentence =
    bp === null
      ? influence
        ? `Der Einfluss von ${from} auf ${to} ist offen.`
        : `Der rechnerische Anteil von ${from} an ${to} ist offen.`
      : influence
        ? `Im Einflussnetz zählt ${from} bei ${to} mit ${figure}.`
        : `Auf ${from} entfallen rechnerisch ${figure} an ${to}.`;
  return {
    source,
    target,
    sentence,
    value: undefined,
    bp,
    amount,
    groups,
    primary: undefined,
  };
}

function sourcesOf(atlas: Atlas, rows: Connection[]): SourceGroup[] {
  return rows.flatMap((row) =>
    relationshipSources(atlas, row).flatMap(([label, fact]) =>
      fact && (fact.evidence.length || fact.conflict)
        ? [{ label, items: fact.evidence, conflict: fact.conflict }]
        : [],
    ),
  );
}
