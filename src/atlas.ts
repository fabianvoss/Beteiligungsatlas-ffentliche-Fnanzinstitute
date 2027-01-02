import { z } from "zod";
import { netViews } from "./views.ts";
import {
  partitionCapitalClasses,
  partitionEndpoint,
} from "./owner-partition.ts";
import {
  classInterest,
  classPercentage,
  validateClassAllocations,
  validateClassHoldings,
} from "./capital-classes.ts";
import {
  add,
  capitalShares,
  equal,
  greater,
  reduce,
  rounded,
  whole,
  type Basis,
  type InfluenceAttributionApproval,
  type UnallocatedReportApproval,
} from "./shares.ts";

const text = z.string().trim().min(1);
const entity = { id: text, short: text };
const date = z.iso.date();
const sourceSchema = z.strictObject({
  id: text,
  title: text,
  publisher: text,
  url: z.url({ protocol: /^https$/ }),
  version: date.nullable(),
  published: date.nullable(),
  announcement: z.url({ protocol: /^https$/ }).optional(),
  retrieved: date,
  from: date.nullable(),
  to: date.nullable(),
});
export const evidence = z
  .array(
    z.strictObject({
      source: text,
      location: text,
      extract: text,
      asOf: date.nullable().optional(),
      from: date.nullable().optional(),
      to: date.nullable().optional(),
    }),
  )
  .default([]);
export type Evidence = z.output<typeof evidence>;
const conflict = z.strictObject({
  question: text,
  checks: z.strictObject({
    entity: text,
    asOf: text,
    basis: text,
    rounding: text,
  }),
});
export type SourceConflict = z.output<typeof conflict>;
function fact<T>(value: z.ZodType<T>) {
  return z
    .strictObject({ value, evidence, conflict: conflict.optional() })
    .refine(
      (f) =>
        !f.conflict ||
        new Set(f.evidence.map((e) => JSON.stringify([e.source, e.location])))
          .size >= 2,
      "Ein Quellenkonflikt benötigt mindestens zwei Fundstellen",
    )
    .transform((f) => ({
      ...f,
      value: f.evidence.length && !f.conflict ? f.value : null,
    }));
}
const money = fact(
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(BigInt),
);
const institution = z.strictObject({
  ...entity,
  name: text,
  kind: z.enum([
    "Bank",
    "Versicherer",
    "Gesellschaft",
    "Bund",
    "Land",
    "Verband",
    "Kommune",
    "Stiftung",
    "Unselbstständige Einheit",
  ]),
  /** Set for a Verband that exists to hold a Sparkasse for its members, unlike a Regionalverband. */
  type: z.literal("Sparkassenzweckverband").optional(),
  /** One node that stands for several, which are not recorded one by one. */
  collective: z.literal(true).optional(),
  aliases: z.array(text).default([]),
  identity: evidence,
  context: evidence,
  form: fact(text).optional(),
  seats: fact(text).optional(),
  function: fact(text).optional(),
  basis: fact(text).optional(),
  structure: z.enum(["vollständig", "teilweise", "nicht erfasst", "entfällt"]),
  capital: money.optional(),
  capitalBasis: fact(text).optional(),
  capitalClasses: z
    .array(z.strictObject({ id: text, name: text, capital: money }))
    .min(1)
    .optional(),
});
const role = z.enum([
  "Trägerschaft",
  "Mitgliedschaft",
  "Zentralbankfunktion",
  "Organisatorische Zuordnung",
  "Treuhand",
  "Komplementärstellung",
]);
export const relationshipKinds = [
  ...role.options,
  "Kapitalbeteiligung",
] as const;
export type RelationshipKind = (typeof relationshipKinds)[number];

/** Basis points, or the fraction as the statutes word it. Either is exact. */
const associationShare = z.union([
  z
    .int()
    .min(1)
    .max(10000)
    .transform((bp) => ({ ...reduce(BigInt(bp), 10000n), fraction: null })),
  z
    .string()
    .regex(/^[1-9]\d*\/[1-9]\d*$/)
    .transform((fraction) => {
      const [numerator, denominator] = fraction.split("/").map(BigInt);
      return { ...reduce(numerator, denominator), fraction };
    }),
]);

const quotePrecision = z
  .union([z.literal(1), z.literal(10), z.literal(100)])
  .default(1);
const relationship = z
  .strictObject({
    id: text,
    source: text,
    target: text,
    role: fact(role).optional(),
    roles: z.array(fact(role)).default([]),
    capitalParticipation: fact(z.literal(true)).optional(),
    capital: money.optional(),
    quote: fact(z.int().min(0).max(10000)).optional(),
    quotePrecision,
    /**
     * What the published amount or quote contains besides the holder's own direct stake.
     * "ungeklärt" states a gap, whether indirect holdings are included, and needs no evidence.
     * An attribution without evidence or with a conflict is just as unproven.
     */
    combined: fact(z.enum(["zugerechnete Anteile", "ungeklärt"]))
      .transform((c) => ({ ...c, value: c.value ?? ("ungeklärt" as const) }))
      .optional(),
    /** The member's share laid down by the Verband. Null states that one exists but is unknown. */
    associationShare: fact(associationShare.nullable()).optional(),
    classShares: z
      .array(
        z.strictObject({
          id: text,
          share: fact(
            z
              .string()
              .regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/)
              .transform(classPercentage)
              .nullable(),
          ),
        }),
      )
      .min(1)
      .optional(),
    classAllocations: z
      .array(
        z.strictObject({
          onward: z.array(text),
          shares: fact(
            z
              .array(z.strictObject({ id: text, part: associationShare }))
              .min(1),
          ),
        }),
      )
      .min(1)
      .optional(),
    /** The source prints the Verbandsanteil rounded to the given quotePrecision. */
    roundedShare: z.literal(true).optional(),
    /** A documented financial majority in a Sparkassenzweckverband without a majority of votes (ADR-0009). */
    noVotingMajority: fact(z.literal(true)).optional(),
    /** The evidence of the Trägerschaft names this holder as the only one. */
    soleHolder: z.literal(true).optional(),
    note: fact(text).optional(),
    context: evidence,
    open: text.optional(),
  })
  .transform((r) => ({
    ...r,
    roles: [...(r.role ? [r.role] : []), ...r.roles],
  }));
const group = z.strictObject({
  ...entity,
  target: text,
  breakdown: evidence,
  members: z.array(text).min(2),
  published: fact(z.int().min(0).max(10000)),
  quotePrecision,
});
const coverage = z
  .array(
    z.strictObject({
      region: text,
      group: text,
      institutions: z.array(text).min(1).optional(),
      regions: z.array(text).min(1).optional(),
      relationship: text,
      status: z.enum(["geprüft", "teilweise erfasst", "offen"]),
      checked: date,
      universe: text.optional(),
      reason: text,
      evidence,
    }),
  )
  .default([]);
/** A place that institutions name as their seat, and the Land it belongs to. */
const place = z.strictObject({
  /** As it stands in `seats`. */
  id: text,
  land: text,
  evidence,
});
const schema = z.strictObject({
  version: z.literal(2),
  asOf: date,
  updated: date,
  scope: text,
  gaps: text,
  sources: z.array(sourceSchema),
  institutions: z.array(institution),
  relationships: z.array(relationship),
  groups: z.array(group).default([]),
  places: z.array(place).default([]),
  coverage,
});
type Snapshot = z.output<typeof schema>;
type Amount = { cents: bigint | null };
function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length)
    throw Error("Doppelte Kennung: " + ids.join(", "));
}

function validate(data: Snapshot) {
  const {
    institutions,
    relationships,
    groups,
    places,
    sources,
    asOf,
    updated,
    coverage,
  } = data;
  unique(places.map((p) => p.id));
  unique(
    coverage.map((c) => JSON.stringify([c.region, c.group, c.relationship])),
  );
  for (const row of coverage) {
    if (row.checked > updated)
      throw Error("Abdeckungsprüfung nach Datenstand: " + row.region);
    if (row.status === "geprüft" && !row.universe)
      throw Error(
        "Geprüfte Abdeckung benötigt eine benannte Grundgesamtheit: " +
          row.region,
      );
  }
  unique([...institutions, ...groups, ...relationships].map((i) => i.id));
  unique(sources.map((s) => s.id));
  unique(relationships.map((r) => JSON.stringify([r.source, r.target])));
  const ids = new Set(institutions.map((i) => i.id));
  const classified = new Map(
    institutions.flatMap((i) =>
      i.capitalClasses ? [[i.id, i.capitalClasses] as const] : [],
    ),
  );
  const units = new Set(
    institutions
      .filter((i) => i.kind === "Unselbstständige Einheit")
      .map((i) => i.id),
  );
  for (const i of institutions) {
    if (i.type && i.kind !== "Verband")
      throw Error(i.type + " ohne Verband: " + i.id);
    if (
      i.capitalClasses &&
      (i.kind !== "Verband" || i.capital || i.capitalBasis)
    )
      throw Error("Kapitalklassen mit anderer Anteilsgrundlage: " + i.id);
    if (
      units.has(i.id) &&
      (i.structure !== "entfällt" || i.capital || i.capitalBasis)
    )
      throw Error(
        "Unselbstständige Einheit mit eigener Kapitalstruktur: " + i.id,
      );
  }
  for (const row of coverage) {
    unique(row.institutions ?? []);
    unique(row.regions ?? []);
    for (const id of row.regions ?? [])
      if (!institutions.some((i) => i.id === id && i.kind === "Land"))
        throw Error("Unbekannte Region der Abdeckung: " + id);
    for (const id of row.institutions ?? [])
      if (!ids.has(id))
        throw Error("Unbekannte Institution der Abdeckung: " + id);
  }
  const assigned = new Set(
    relationships
      .filter((r) =>
        r.roles.some((role) => role.value === "Organisatorische Zuordnung"),
      )
      .map((r) => r.target),
  );
  for (const r of relationships) {
    if (!ids.has(r.source) || !ids.has(r.target) || r.source === r.target)
      throw Error("Ungültige Beziehung: " + r.id);
    if (!r.roles.length && !r.capital && !r.quote && !r.capitalParticipation)
      throw Error("Beziehungsart fehlt: " + r.id);
    if (r.combined && !r.capital && !r.quote)
      throw Error("Zusammengefasste Quote ohne Quote oder Betrag: " + r.id);
    if (r.classShares && !classified.has(r.target))
      throw Error("Klassenanteil ohne Kapitalklassen: " + r.id);
    if (
      classified.has(r.target) &&
      (r.capital || r.quote || r.capitalParticipation || r.associationShare)
    )
      throw Error("Kapitalklassen mit anderer Anteilsgrundlage: " + r.id);
    if (
      r.classShares &&
      !r.roles.some((role) => role.value === "Mitgliedschaft")
    )
      throw Error("Klassenanteil ohne belegte Mitgliedschaft: " + r.id);
    unique(
      r.roles.flatMap((role) => (role.value === null ? [] : [role.value])),
    );
    /**
     * A unit has no capital of its own. It may hold a stake for its Rechtsträger
     * if its assignment is proven and the note names the legal holder (ADR-0010).
     */
    if (
      (r.capital || r.quote || r.capitalParticipation) &&
      (units.has(r.target) ||
        (units.has(r.source) && !(assigned.has(r.source) && r.note?.value)))
    )
      throw Error("Unselbstständige Einheit mit Kapitalbeteiligung: " + r.id);
    if (
      r.associationShare &&
      !r.roles.some(
        (role) => (role.value ?? "Mitgliedschaft") === "Mitgliedschaft",
      )
    )
      throw Error("Verbandsanteil ohne Mitgliedschaft: " + r.id);
    if (r.noVotingMajority) {
      const share = r.associationShare?.value;
      if (
        !share ||
        share.numerator * 2n <= share.denominator ||
        !r.roles.some((role) => role.value === "Mitgliedschaft") ||
        !institutions.some(
          (i) => i.id === r.target && i.type === "Sparkassenzweckverband",
        )
      )
        throw Error(
          "Stimmenmehrheitsausnahme ohne belegten Mehrheitsanteil am Sparkassenzweckverband: " +
            r.id,
        );
    }
    if (r.soleHolder) {
      if (units.has(r.target))
        throw Error("Unselbstständige Einheit mit alleinigem Träger: " + r.id);
      if (!r.roles.some((role) => role.value === "Trägerschaft"))
        throw Error("Alleiniger Träger ohne belegte Trägerschaft: " + r.id);
      const others = relationships.filter(
        (other) => other.target === r.target && other !== r,
      );
      if (
        others.some((other) =>
          other.roles.some(
            (role) => (role.value ?? "Trägerschaft") === "Trägerschaft",
          ),
        )
      )
        throw Error("Weiterer oder ungeklärter Träger neben: " + r.id);
    }
  }
  for (const [id, classes] of classified)
    validateClassHoldings(
      classes,
      relationships.filter((r) => r.target === id),
    );
  const allocations = relationships.filter((r) => r.classAllocations);
  if (allocations.length) {
    const byId = new Map(relationships.map((r) => [r.id, r]));
    for (const edge of allocations)
      validateClassAllocations(edge, classified.get(edge.source), byId);
  }
  for (const g of groups) {
    unique(g.members);
    if (!ids.has(g.target)) throw Error("Unbekanntes Ziel: " + g.target);
  }
  if (updated < asOf) throw Error("Stichtag nach Datenstand");
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  for (const s of sources) {
    if (
      (s.from && s.to && s.from > s.to) ||
      (s.version && s.version > s.retrieved) ||
      (s.published && s.published > s.retrieved) ||
      s.retrieved > updated
    )
      throw Error("Widersprüchliche Zeitangaben: " + s.id);
  }
  function check(items: Evidence = [], contextual = false) {
    for (const ref of items) {
      const source = sourceById.get(ref.source);
      if (!source) throw Error("Unbekannte Quelle: " + ref.source);
      validateEvidenceTime(ref, source, asOf, contextual);
    }
  }
  function checkFact(value?: {
    evidence: Evidence;
    conflict?: SourceConflict;
  }) {
    if (value) check(value.evidence, !!value.conflict);
  }
  for (const i of institutions) {
    check(i.identity, true);
    check(i.context, true);
    for (const value of [
      i.form,
      i.seats,
      i.function,
      i.basis,
      i.capital,
      i.capitalBasis,
      ...(i.capitalClasses?.map((row) => row.capital) ?? []),
    ])
      checkFact(value);
  }
  for (const r of relationships) {
    for (const value of [
      ...r.roles,
      r.capitalParticipation,
      r.capital,
      r.quote,
      r.combined,
      r.associationShare,
      r.noVotingMajority,
      ...(r.classShares?.map((row) => row.share) ?? []),
      ...(r.classAllocations?.map((row) => row.shares) ?? []),
    ])
      checkFact(value);
    check(r.note?.evidence, true);
    check(r.context, true);
  }
  for (const g of groups) {
    check(g.breakdown);
    checkFact(g.published);
  }
  for (const p of places) {
    if (!p.evidence.length) throw Error("Ort ohne Beleg: " + p.id);
    if (!institutions.some((i) => i.id === p.land && i.kind === "Land"))
      throw Error("Unbekanntes Land: " + p.id);
    check(p.evidence);
  }
  for (const row of coverage) check(row.evidence, true);
}

/** Context may describe an earlier or later observation. Operative facts must apply at the atlas Stichtag. */
export function validateEvidenceTime(
  ref: Evidence[number],
  source: Pick<z.output<typeof sourceSchema>, "from" | "to">,
  asOf: string,
  contextual = false,
) {
  const from = ref.from ?? source.from;
  const to = ref.to ?? source.to;
  const referenceDate = contextual
    ? ref.asOf === undefined
      ? asOf
      : ref.asOf
    : asOf;
  if (
    (from && to && from > to) ||
    (source.from && ref.to && source.from > ref.to) ||
    (source.to && ref.from && source.to < ref.from) ||
    (!contextual && ref.asOf !== undefined && ref.asOf !== asOf) ||
    (referenceDate &&
      ((from && from > referenceDate) ||
        (to && to < referenceDate) ||
        (source.from && source.from > referenceDate) ||
        (source.to && source.to < referenceDate)))
  )
    throw Error(
      "Widersprüchliche Zeitangaben: " + ref.source + " · " + ref.location,
    );
}

function sum(rows: Amount[]) {
  let total = 0n;
  for (const { cents } of rows) {
    if (cents === null) return null;
    total += cents;
  }
  return total;
}

export type Institution = {
  id: string;
  short: string;
  kind: z.infer<typeof institution>["kind"];
  type?: z.infer<typeof institution>["type"];
};
export type Relationship = {
  id: string;
  source: string;
  target: string;
  kinds: RelationshipKind[];
  kind: string;
  /** The Kapitalquote. */
  bp: number | null;
  /** The Verbandsanteil, which is no Kapitalquote. */
  associationBp?: number | null;
};
export type Graph = {
  institutions: Institution[];
  relationships: Relationship[];
};

function quote(cents: bigint | null, base: bigint | null) {
  return cents === null || base === null
    ? null
    : Number((cents * 10000n + base / 2n) / base);
}
/** Whether a published quote can be the rounded result of these amounts. */
function matches(cents: bigint, base: bigint, bp: number, precision: number) {
  const { min, max } = rounded(bp, precision);
  return cents * 20000n >= min * base && cents * 20000n <= max * base;
}
function resolvedBasis(
  target: Pick<
    Snapshot["institutions"][number],
    "capital" | "capitalBasis" | "capitalClasses"
  >,
) {
  const open =
    target.capitalBasis !== undefined && target.capitalBasis.value === null;
  const classCapital = target.capitalClasses?.reduce(
    (sum, { capital }) => sum + capital.value!,
    0n,
  );
  return {
    open,
    base: open ? null : (classCapital ?? target.capital?.value ?? null),
  };
}
function resolve(
  r: Snapshot["relationships"][number],
  target: Pick<
    Snapshot["institutions"][number],
    "capital" | "capitalBasis" | "capitalClasses"
  >,
) {
  const { open, base } = resolvedBasis(target);
  const cents = r.capital?.value ?? null;
  const published = r.quote?.value ?? null;
  const computed = quote(cents, base);
  const classStake =
    target.capitalClasses && r.classShares
      ? classInterest(target.capitalClasses, r.classShares)
      : undefined;
  const weighted = classStake?.weighted?.value;
  if (
    base !== null &&
    cents !== null &&
    published !== null &&
    !matches(cents, base, published, r.quotePrecision)
  )
    throw Error("Abweichung von der veröffentlichten Kapitalquote: " + r.id);
  if (published !== null && published % r.quotePrecision !== 0)
    throw Error("Ungültige Rundungsgenauigkeit der Kapitalquote: " + r.id);
  const bp = open
    ? null
    : weighted
      ? quote(weighted.numerator, weighted.denominator)
      : (computed ?? published);
  const hasCapital =
    r.capitalParticipation?.value === true ||
    cents !== null ||
    published !== null ||
    !!classStake?.components.some(({ share }) => share);
  const kinds: RelationshipKind[] = r.roles.flatMap((role) =>
    role.value === null ? [] : [role.value],
  );
  if (hasCapital) kinds.push("Kapitalbeteiligung");
  const share = r.associationShare?.value ?? null;
  return {
    ...r,
    quote: open && r.quote ? { ...r.quote, value: null } : r.quote,
    kinds,
    kind: kinds.length ? kinds.join(" und ") : null,
    cents,
    bp,
    associationBp: share && quote(share.numerator, share.denominator),
    ...(classStake && { classStake }),
  };
}
export type Connection = ReturnType<typeof resolve>;

/** The shares a Verband lays down for its members. */
function associationShares(
  target: Pick<Snapshot["institutions"][number], "id" | "kind" | "structure">,
  incoming: Connection[],
) {
  const stated = incoming.filter((r) => r.associationShare);
  if (!stated.length) return null;
  if (target.kind !== "Verband")
    throw Error("Verbandsanteil an einem anderen Ziel: " + target.id);
  if (incoming.some((r) => r.capital || r.quote || r.capitalParticipation))
    throw Error("Verbandsanteil neben Kapitalbeteiligung: " + target.id);
  const known = stated.flatMap((r) => r.associationShare?.value ?? []);
  // Allow half the published step either way for each rounded share.
  const spread = stated.map((r) => {
    const value = r.associationShare?.value;
    if (!value || !r.roundedShare) return value;
    const bp = Number(quote(value.numerator, value.denominator));
    if (bp % r.quotePrecision !== 0)
      throw Error("Ungültige Rundungsgenauigkeit des Verbandsanteils: " + r.id);
    const { min, max } = rounded(bp, r.quotePrecision);
    return { min: reduce(min, 20000n), max: reduce(max, 20000n) };
  });
  const low = add(spread.flatMap((s) => (s ? ["min" in s ? s.min : s] : [])));
  const high = add(spread.flatMap((s) => (s ? ["max" in s ? s.max : s] : [])));
  const members = incoming.filter(
    (r) => r.associationShare || r.kinds.includes("Mitgliedschaft"),
  );
  // Only "teilweise" leaves room for members that are not recorded yet.
  if (
    greater(low, whole) ||
    (known.length === members.length &&
      target.structure !== "teilweise" &&
      greater(whole, high))
  )
    throw Error(
      `Verbandsanteile ergeben nicht 100 %: ${target.id}. Sind noch nicht alle Mitglieder erfasst, braucht der Verband structure: "teilweise".`,
    );
  const complete =
    known.length === stated.length &&
    !greater(low, whole) &&
    !greater(whole, high);
  return {
    complete,
    /** Beside complete shares the other members have none, otherwise theirs are open. */
    rows: complete ? stated : members,
  };
}

/** Each institution is measured by one basis only, so that nothing counts twice. */
function measuredBy(
  capital: Connection[],
  association: ReturnType<typeof associationShares>,
  holders: Connection[],
): { basis: Basis; rows: Connection[] } {
  if (capital.length) return { basis: "Kapitalquote", rows: capital };
  if (association) return { basis: "Verbandsanteil", rows: association.rows };
  return {
    basis: "Alleinige Trägerschaft",
    rows: holders.filter((r) => r.soleHolder),
  };
}

function capitalStructure(
  target: Pick<
    Snapshot["institutions"][number],
    "structure" | "capital" | "capitalBasis" | "capitalClasses" | "id"
  >,
  incoming: Connection[],
  summaries: Snapshot["groups"],
) {
  const { open, base } = resolvedBasis(target);
  const basisLabel = target.capitalBasis
    ? (target.capitalBasis.value ?? "Kapital (Bezugsgröße offen)")
    : "Stammkapital";
  const rows = incoming.filter(
    (r) => r.capital || r.quote || r.capitalParticipation || r.classStake,
  );
  const status = target.structure;
  if (
    (status === "entfällt" || status === "nicht erfasst") &&
    (rows.length || target.capital)
  )
    throw Error("Widersprüchliche Kapitalstruktur: " + target.id);
  // Such a quote may include the share of another holder, so the rows need not add up.
  const combined = (list: Connection[]) => list.some((r) => r.combined);
  const known = rows.reduce((s, r) => s + (r.cents ?? 0n), 0n);
  const excess = base !== null && known > base;
  if (excess && !combined(rows))
    throw Error("Belegte Beträge übersteigen das " + basisLabel);
  const total =
    !open && !excess && status === "vollständig" && rows.length
      ? sum(rows)
      : null;
  if (status === "vollständig" && !rows.length)
    throw Error("Kapitalbeteiligungen fehlen");
  if (base !== null && total !== null && total !== base)
    throw Error("Abweichung vom " + basisLabel);
  // Use exact cents wherever possible and allow half a reporting unit on published quotes.
  const scale = base ?? 1n;
  const full = 20000n * scale;
  const bounds = (list: Connection[]) => {
    let minimum = 0n;
    let maximum = 0n;
    for (const r of list) {
      if (r.cents !== null && base !== null) {
        minimum += r.cents * 20000n;
        maximum += r.cents * 20000n;
      } else if (r.bp !== null) {
        const { min, max } = rounded(r.bp, r.quotePrecision);
        minimum += min * scale;
        maximum += max * scale;
      } else {
        maximum += full;
      }
    }
    return { minimum, maximum };
  };
  const { minimum, maximum } = bounds(rows);
  const overlapping = minimum > full && combined(rows);
  if (
    !open &&
    ((minimum > full && !overlapping) ||
      (status === "vollständig" && maximum < full))
  )
    throw Error("Unerklärte Summe der Kapitalquoten: " + target.id);
  const complete = total !== null && base !== null;
  const quoteTotal = complete
    ? 10000
    : !open &&
        !overlapping &&
        status === "vollständig" &&
        rows.every((r) => r.bp !== null)
      ? rows.reduce((sum, r) => sum + r.bp!, 0)
      : null;
  const conflicted = Boolean(
    target.capital?.conflict ||
    target.capitalBasis?.conflict ||
    rows.some(
      (r) =>
        r.capital?.conflict ||
        r.quote?.conflict ||
        r.capitalParticipation?.conflict,
    ),
  );
  const groups = summaries.map((g) => {
    const members = rows.filter((r) => g.members.includes(r.source));
    if (members.length !== g.members.length)
      throw Error("Unbekanntes Gruppenmitglied: " + g.id);
    const cents = combined(members) ? null : sum(members);
    if ((g.published.value ?? 0) % g.quotePrecision !== 0)
      throw Error("Ungültige Rundungsgenauigkeit des Gruppenwerts: " + g.id);
    if (
      cents !== null &&
      base !== null &&
      g.published.value !== null &&
      !matches(cents, base, g.published.value, g.quotePrecision)
    )
      throw Error("Abweichung vom veröffentlichten Gruppenwert");
    const published = open ? null : g.published.value;
    const { min, max } = rounded(published ?? 0, g.quotePrecision);
    const own = bounds(members);
    const others = bounds(rows.filter((r) => !members.includes(r)));
    return {
      ...g,
      members,
      cents,
      bp: quote(cents, base),
      published: { ...g.published, value: published },
      /** The proven shares leave no room for the published value, even allowing for rounding. */
      contradicted:
        published !== null &&
        // A quote that includes other shares is an upper limit, not a lower one.
        (min * scale > own.maximum ||
          (!combined(members) && max * scale < own.minimum) ||
          (!combined(rows) && min * scale > full - others.minimum)),
    };
  });
  return {
    status,
    base,
    basisLabel,
    rows,
    total,
    /** The recorded amounts together, unless some may be included in others. */
    known: combined(rows) && !complete ? null : known,
    complete,
    overlapping,
    quoteTotal,
    conflicted,
    groups,
  };
}

function indexByTarget<T extends { target: string }>(rows: T[]) {
  const index = new Map<string, T[]>();
  for (const row of rows) {
    if (!index.has(row.target)) index.set(row.target, []);
    index.get(row.target)!.push(row);
  }
  return index;
}

export function loadAtlas(
  input: unknown,
  options: {
    associationEndpoints?: "acyclic" | "cycles";
    /** Separately staged proof of ordinary non-mutual voting closure in circles. */
    influenceCycles?: boolean;
    /** Explicitly approved relation IDs, never a blanket rule for combined quotes. */
    nonDivisibleAttributed?: readonly string[];
    /** Named, separately proved legal votes or reported dependent-group proxies. */
    influenceAttributions?: readonly InfluenceAttributionApproval[];
    /** Reported group aggregates excluded from economic ownership, on the same named source proof. */
    reportedAggregates?: readonly string[];
    /** Source-backed indirect or held-in-trust reports without proved allocation or voting. */
    unallocatedReports?: readonly UnallocatedReportApproval[];
  } = {},
) {
  if (options.unallocatedReports?.length && !options.associationEndpoints)
    throw Error("#190: ungeklärte Zurechnung nur im Verbands-Opt-in");
  if (options.reportedAggregates?.length && !options.associationEndpoints)
    throw Error("#190: Konzernangabe nur im Verbands-Opt-in");
  if (options.nonDivisibleAttributed?.length && !options.associationEndpoints)
    throw Error("#190: Zurechnung nur im Verbands-Opt-in");
  if (options.influenceCycles && !options.associationEndpoints)
    throw Error("#190: Einfluss bei Kreisen nur im Verbands-Opt-in");
  if (options.influenceAttributions?.length && !options.associationEndpoints)
    throw Error("#190: Einflusszurechnung nur im Verbands-Opt-in");
  const data = schema.parse(input);
  validate(data);
  const institutions = data.institutions.map((i) => ({
    ...i,
    name: i.identity.length ? i.name : null,
  }));
  const byId = new Map(institutions.map((i) => [i.id, i]));
  const landOf = new Map(data.places.map((p) => [p.id, p.land]));
  const connections = data.relationships.map((r) =>
    resolve(r, byId.get(r.target)!),
  );
  const byConnection = new Map(connections.map((r) => [r.id, r]));
  const incoming = indexByTarget(connections);
  const groups = indexByTarget(data.groups);
  const outgoing = new Map<string, Connection[]>();
  const pending = new Map<string, Connection[]>();
  const graph: Graph = { institutions, relationships: [] };
  for (const r of connections) {
    if (!r.kind) {
      for (const id of [r.source, r.target]) {
        if (!pending.has(id)) pending.set(id, []);
        pending.get(id)!.push(r);
      }
      continue;
    }
    graph.relationships.push({ ...r, kind: r.kind });
    if (!outgoing.has(r.source)) outgoing.set(r.source, []);
    outgoing.get(r.source)!.push(r);
  }
  const profiles = new Map(
    institutions.map((i) => {
      const all = incoming.get(i.id) ?? [];
      const received = all.filter((r) => r.kind);
      const sent = outgoing.get(i.id) ?? [];
      const neighbors = new Set([
        ...received.map((r) => r.source),
        ...sent.map((r) => r.target),
      ]);
      const structure = capitalStructure(i, all, groups.get(i.id) ?? []);
      const association = associationShares(i, all);
      const holders = received.filter((r) => r.kinds.includes("Trägerschaft"));
      return [
        i.id,
        {
          ...i,
          /** The Land of each recorded seat. A Land lies in itself. */
          lands:
            i.kind === "Land"
              ? [i.id]
              : (i.seats?.value?.split(/, | und /) ?? []).flatMap(
                  (seat) => landOf.get(seat) ?? [],
                ),
          holders,
          investments: sent.filter((r) =>
            r.kinds.includes("Kapitalbeteiligung"),
          ),
          institutionalConnections: [...received, ...sent].filter((r) =>
            r.kinds.some(
              (kind) =>
                kind !== "Trägerschaft" && kind !== "Kapitalbeteiligung",
            ),
          ),
          sponsorships: sent.filter(
            (r) =>
              r.kinds.includes("Trägerschaft") &&
              !r.kinds.includes("Kapitalbeteiligung"),
          ),
          pending: pending.get(i.id) ?? [],
          connections: neighbors.size,
          structure,
          association,
          stakes: measuredBy(structure.rows, association, holders),
        },
      ];
    }),
  );
  function search(term: string) {
    const normalize = (s: string) =>
      s.toLowerCase().replace(/[^a-zäöüß0-9]/g, "");
    const query = normalize(term);
    if (!query) return [];
    return institutions
      .flatMap((institution) => {
        const labels = [
          institution.short,
          institution.name,
          ...institution.aliases,
        ];
        const matches = labels
          .filter((label) => label !== null)
          .map(normalize)
          .filter((label) => label.includes(query));
        if (!matches.length) return [];
        const rank = Math.min(
          ...matches.map((label) =>
            label === query ? 0 : label.startsWith(query) ? 1 : 2,
          ),
        );
        return [{ institution, rank }];
      })
      .sort(
        (a, b) =>
          a.rank - b.rank ||
          a.institution.short.localeCompare(b.institution.short, "de"),
      )
      .map(({ institution }) => institution);
  }
  function profile(id: string) {
    const value = profiles.get(id);
    if (!value) throw Error("Unbekannte Institution: " + id);
    return value;
  }
  function relationship(id: string) {
    const value = byConnection.get(id);
    if (!value) throw Error("Unbekannte Beziehung: " + id);
    return value;
  }
  /** The Länder of its seat, none if there is no evidence for it. */
  const landsOf = (id: string) => profiles.get(id)?.lands ?? [];
  const { asOf, updated, scope, gaps, sources, coverage } = data;
  const endpointMode = options.associationEndpoints
    ? {
        partition: partitionEndpoint,
        partitionCapitalClasses,
        cycles: options.associationEndpoints === "cycles",
        influenceCycles: options.influenceCycles,
        nonDivisibleAttributed: options.nonDivisibleAttributed,
        influenceAttributions: options.influenceAttributions,
        reportedAggregates: options.reportedAggregates,
        unallocatedReports: options.unallocatedReports,
      }
    : undefined;
  const { capitalShare, capitalChains, capitalNet, entrusted, core } =
    capitalShares(connections, profile, new Set(), endpointMode);
  const views = netViews(core);
  return {
    asOf,
    updated,
    scope,
    gaps,
    associationEndpoints: !!endpointMode,
    sources,
    coverage,
    graph,
    profile,
    landsOf,
    relationship,
    search,
    capitalShare,
    capitalChains,
    entrusted,
    influenceNet: views.influenceNet,
    assetsNet: views.assetsNet,
    capitalNet,
    unallocatedReport: core.unallocatedReport,
  };
}
export type ProfileData = ReturnType<ReturnType<typeof loadAtlas>["profile"]>;

/** An ordered collection of verified data stands. A later entry supersedes
 * an earlier entry with the same Stichtag and Recherchestand. */
export function loadAtlasVersions(
  entries: {
    id: string;
    snapshot: unknown;
    options?: Parameters<typeof loadAtlas>[1];
  }[],
) {
  unique(entries.map((entry) => entry.id));
  const versions = new Map(
    entries.map(({ id, snapshot, options }) => [
      id,
      loadAtlas(snapshot, options),
    ]),
  );
  const chronological = [...versions.values()].sort(
    (a, b) =>
      a.asOf.localeCompare(b.asOf) || a.updated.localeCompare(b.updated),
  );
  const current = chronological.at(-1);
  if (!current) throw Error("Kein verifizierter Datenstand");
  return {
    current,
    at(id: string) {
      const atlas = versions.get(id);
      if (!atlas) throw Error("Unbekannter Datenstand: " + id);
      return atlas;
    },
  };
}

const rawRecords = z.array(z.looseObject({ id: text }));
const rawSnapshot = z.strictObject({
  version: z.literal(2),
  asOf: date,
  updated: date,
  scope: text,
  gaps: text,
  sources: rawRecords,
  institutions: rawRecords,
  relationships: rawRecords,
  groups: rawRecords.default([]),
  places: rawRecords.default([]),
  coverage,
});
const fragmentSchema = rawSnapshot.partial();
/** JSON with object keys in a fixed order. The order of lists still counts. */
function canonical(value: unknown) {
  return JSON.stringify(value, (_key, inner) =>
    inner && typeof inner === "object" && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : inner,
  );
}
function mergeRecords<T extends { id: string }>(...lists: T[][]) {
  const records = new Map<string, T>();
  for (const list of lists) unique(list.map((item) => item.id));
  for (const item of lists.flat()) {
    const existing = records.get(item.id);
    if (existing && canonical(existing) !== canonical(item))
      throw Error("Widersprüchliche Einträge: " + item.id);
    records.set(item.id, item);
  }
  return [...records.values()];
}

/** Combine research fragments at exactly one Stichtag, before validation. */
export function composeSnapshot(base: unknown, ...fragments: unknown[]) {
  const result = rawSnapshot.parse(base);
  for (const input of fragments) {
    const fragment = fragmentSchema.parse(input);
    if (fragment.asOf && fragment.asOf !== result.asOf)
      throw Error("Abweichender Stichtag im Datenbestand");
    if (fragment.updated && fragment.updated > result.updated)
      result.updated = fragment.updated;
    if (fragment.scope) result.scope += " · " + fragment.scope;
    if (fragment.gaps) result.gaps += " " + fragment.gaps;
    for (const key of [
      "sources",
      "institutions",
      "relationships",
      "groups",
      "places",
    ] as const)
      result[key] = mergeRecords(result[key], fragment[key] ?? []);
    unique(
      (fragment.coverage ?? []).map((row) =>
        JSON.stringify([row.region, row.group, row.relationship]),
      ),
    );
    const rows = new Map(
      result.coverage.map((row) => [
        JSON.stringify([row.region, row.group, row.relationship]),
        row,
      ]),
    );
    for (const row of fragment.coverage ?? []) {
      const key = JSON.stringify([row.region, row.group, row.relationship]);
      if (!rows.has(key) || rows.get(key)!.checked <= row.checked)
        rows.set(key, row);
    }
    result.coverage = [...rows.values()];
  }
  return result;
}
