import type {
  Connection,
  Evidence,
  SourceConflict,
  loadAtlas,
} from "./atlas.ts";
import { netOf, type Entry } from "./net-of.ts";
import {
  associationFigure,
  associationNoteText,
  euro,
  isZweckverbandName,
  percent,
} from "./share-figure.ts";
import type { Sight } from "./sights.ts";
import type { RingOwner } from "./owner-ring.ts";

type Atlas = ReturnType<typeof loadAtlas>;

export type SheetEntry = Entry & { amount?: string; notice?: string };
type Fact = { label: string; value: string };
type SourceGroup = {
  label: string;
  items: Evidence;
  conflict?: SourceConflict;
};

type Sourced = { evidence: Evidence; conflict?: SourceConflict };

function relationshipSources(atlas: Atlas, row: Connection) {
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

function entries(atlas: Atlas, list: Entry[]): SheetEntry[] {
  return list
    .map((entry) => {
      if (!("relationship" in entry.opens)) return entry;
      const row = atlas.relationship(entry.opens.relationship);
      return {
        ...entry,
        figure:
          row.associationShare && row.bp === null
            ? associationFigure(row)
            : entry.figure,
        ...(row.cents !== null && { amount: euro(row.cents) }),
        ...(row.capital && row.bp === null && entry.figure !== "offen"
          ? { notice: "Kapitalquote offen" }
          : row.capital && row.cents === null
            ? { notice: "Betrag offen" }
            : {}),
      };
    })
    .sort((a, b) => (b.share ?? -1) - (a.share ?? -1));
}

function ringOwner(
  atlas: Atlas,
  owners: SheetEntry[],
  owner: SheetEntry,
  base: bigint | null,
): RingOwner {
  const name = atlas.profile(owner.id).short;
  const { opens, share, unknown } = owner;
  if ("stake" in opens) {
    const { total, known, openClassAllocation } = opens.stake;
    if (openClassAllocation && share === null) return { name, share: null };
    const exact = total.state === "berechnet" ? total : known;
    const geometry =
      exact.state === "berechnet"
        ? (100 * Number(exact.value.numerator)) /
          Number(exact.value.denominator)
        : undefined;
    return {
      name,
      share,
      unknown,
      geometry: Number.isFinite(geometry) ? geometry : undefined,
    };
  }
  const row = atlas.relationship(opens.relationship);
  if (owners.length === 1 && row.soleHolder && share === null)
    return { name, share: 100 };
  const association = row.bp === null ? row.associationShare?.value : undefined;
  const geometry = association
    ? (100 * Number(association.numerator)) / Number(association.denominator)
    : base && row.cents !== null
      ? (100 * Number(row.cents)) / Number(base)
      : undefined;
  return { name, share, geometry };
}

/** The contents of the sheet, from the same relations as the selected map. */
export function sheet(atlas: Atlas, id: string, sight: Sight) {
  const p = atlas.profile(id);
  const direct = netOf(atlas, id, "direct");
  const net = sight === "direct" ? direct : netOf(atlas, id, sight);
  const owners = entries(atlas, net.owners);
  const holdings = entries(atlas, net.holdings);
  const members = sight === "direct" ? entries(atlas, direct.members) : [];
  const relationships = direct.lines.map(({ recorded }) =>
    atlas.relationship(recorded!),
  );
  const displayedDirect = new Set(
    [...owners, ...holdings, ...members].flatMap(({ opens }) =>
      "relationship" in opens ? [opens.relationship] : [],
    ),
  );
  const additional = relationships
    .filter((row) => !displayedDirect.has(row.id))
    .filter(
      (row) =>
        sight === "direct" ||
        !direct.members.some(
          ({ opens }) =>
            "relationship" in opens && opens.relationship === row.id,
        ),
    )
    .concat(p.pending)
    .map((row) => ({
      relationship: row.id,
      id: row.source === p.id ? row.target : row.source,
      figure: row.open ?? row.kind ?? "Prüfung offen",
    }));
  const coverage = atlas.coverage.filter((row) =>
    row.institutions?.includes(id),
  );

  const more: Fact[] = [];
  function fact(label: string, value: string | null | undefined) {
    if (value) more.push({ label, value });
  }
  const purpose = p.function?.value?.split(";")[0]?.trim();
  if (purpose !== p.function?.value) fact("Funktion", p.function?.value);
  if (p.form) fact("Rechtsform", p.form.value ?? "offen");
  if (p.basis) fact("Rechtsgrundlagen", p.basis.value ?? "offen");
  if (p.structure.status !== "entfällt" && p.structure.base !== null)
    fact(p.structure.basisLabel, euro(p.structure.base));
  if (p.structure.quoteTotal !== null)
    fact("Summe", percent(p.structure.quoteTotal));
  if (p.association) {
    fact("Verbandsanteile", associationNoteText(isZweckverbandName(p)));
    if (p.association.complete) {
      // Preserve the sum of the separately published rounded figures.
      const rounded = p.association.rows.every((row) => row.roundedShare);
      const sum = rounded
        ? p.association.rows.reduce(
            (total, row) => total + row.associationBp!,
            0,
          )
        : 10000;
      fact("Summe der Verbandsanteile", sum === 10000 ? "100 %" : percent(sum));
      if (sum !== 10000)
        fact("Rundung", "Die veröffentlichten Anteile sind gerundet.");
    }
  }
  if (p.capitalBasis) fact("Bezugsgröße", p.capitalBasis.value ?? "offen");
  if (p.structure.overlapping)
    fact(
      "Kapitalquoten",
      "Quoten überlappen. Eine Summe wird deshalb nicht gebildet.",
    );
  if (p.structure.quoteTotal !== null && p.structure.quoteTotal !== 10000)
    fact("Kapitalquoten", "Die veröffentlichten Quoten sind gerundet.");
  for (const row of p.capitalClasses ?? [])
    fact(row.name, euro(row.capital.value));
  for (const group of p.structure.groups) {
    fact(
      group.short,
      group.bp === null
        ? "Berechnung offen"
        : euro(group.cents) +
            " ÷ " +
            euro(p.structure.base) +
            " × 100 ≈ " +
            percent(group.bp),
    );
    fact("Veröffentlichte Gruppenquote", percent(group.published.value));
    if (group.contradicted)
      fact(
        "Quellenkonflikt",
        "Die veröffentlichte Gruppenquote widerspricht den belegten Einzelanteilen.",
      );
  }

  const fields: [string, Sourced | undefined][] = [
    ["Identität", { evidence: p.identity }],
    ["Rechtsform", p.form],
    ["Sitz", p.seats],
    ["Funktion", p.function],
    ["Rechtsgrundlagen", p.basis],
    ["Weitere Grundlagen", { evidence: p.context }],
    [p.structure.basisLabel, p.capital],
    ["Bezugsgröße", p.capitalBasis],
    ...(p.capitalClasses ?? []).map(({ name, capital }): [string, Sourced] => [
      name,
      capital,
    ]),
    ...p.structure.groups.flatMap(
      ({ short, published, breakdown }): [string, Sourced][] => [
        [short + " · veröffentlichte Quote", published],
        [short + " · Aufgliederung", { evidence: breakdown }],
      ],
    ),
    ...[...relationships, ...p.pending].flatMap((row) =>
      relationshipSources(atlas, row),
    ),
  ];
  const sources: SourceGroup[] = fields.flatMap(([label, field]) =>
    field && (field.evidence.length || field.conflict)
      ? [{ label, items: field.evidence, conflict: field.conflict }]
      : [],
  );
  const gaps: { owners?: string; holdings?: string } = {};
  if (p.association && !p.association.complete)
    gaps.owners = "Die Verbandsanteile sind noch nicht vollständig erfasst.";
  else if (p.structure.conflicted)
    gaps.owners = "Quellenkonflikt in der Kapitalstruktur.";
  else if (
    p.structure.status === "nicht erfasst" &&
    !owners.some(({ share }) => share !== null)
  )
    gaps.owners = "Kapitalstruktur noch nicht erfasst.";
  else if (p.structure.status === "teilweise")
    gaps.owners = "Die Kapitalstruktur ist erst teilweise erfasst.";
  if (!holdings.length && (sight === "direct" || owners.length))
    gaps.holdings = "Für diese Ansicht sind keine Beteiligungen erfasst.";

  return {
    id,
    title: p.short,
    fullName: p.name === p.short ? undefined : (p.name ?? "Name offen"),
    kind: p.kind,
    seat: p.seats ? (p.seats.value ?? "Sitz offen") : undefined,
    purpose,
    owners,
    ownerRing:
      !net.calculated && (p.structure.overlapping || p.structure.conflicted)
        ? undefined
        : {
            rows: owners.map((owner) =>
              ringOwner(
                atlas,
                owners,
                owner,
                p.structure.complete ? p.structure.base : null,
              ),
            ),
            complete:
              !net.calculated &&
              (p.structure.quoteTotal !== null ||
                Boolean(p.association?.complete)),
          },
    members,
    holdings,
    memberCount: direct.members.length,
    gaps,
    more,
    additional,
    coverage,
    sources,
    sourceCount: new Set(
      sources.flatMap(({ items }) => items.map(({ source }) => source)),
    ).size,
    asOf: atlas.asOf,
  };
}
