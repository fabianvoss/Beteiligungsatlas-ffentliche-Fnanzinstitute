import { z } from "zod";

const text = z.string().trim().min(1);
const entity = { id: text, short: text };
const date = z.iso.date();
const source = z.strictObject({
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
      asOf: date.optional(),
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
    "Gesellschaft",
    "Land",
    "Verband",
    "Kommune",
    "Unselbstständige Einheit",
  ]),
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
});
const role = z.enum([
  "Trägerschaft",
  "Mitgliedschaft",
  "Zentralbankfunktion",
  "Organisatorische Zuordnung",
  "Treuhand",
  "Komplementärstellung",
]);
export type InstitutionalRole = z.infer<typeof role>;
const relationship = z.strictObject({
  id: text,
  source: text,
  target: text,
  role: fact(role).optional(),
  capital: money.optional(),
  quote: fact(z.int().min(0).max(10000)).optional(),
  note: fact(text).optional(),
  context: evidence,
  open: text.optional(),
});
const group = z.strictObject({
  ...entity,
  target: text,
  breakdown: evidence,
  members: z.array(text).min(2),
  published: fact(z.int().min(0).max(10000)),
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
const schema = z.strictObject({
  version: z.literal(2),
  asOf: date,
  updated: date,
  scope: text,
  gaps: text,
  sources: z.array(source),
  institutions: z.array(institution),
  relationships: z.array(relationship),
  groups: z.array(group).default([]),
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
    sources,
    asOf,
    updated,
    coverage,
  } = data;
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
  for (const r of relationships) {
    if (!ids.has(r.source) || !ids.has(r.target) || r.source === r.target)
      throw Error("Ungültige Beziehung: " + r.id);
    if (!r.role && !r.capital && !r.quote)
      throw Error("Beziehungsart fehlt: " + r.id);
    if (
      r.role?.value &&
      r.role.value !== "Trägerschaft" &&
      (r.capital || r.quote)
    )
      throw Error("Kapitalangabe bei institutioneller Beziehung: " + r.id);
  }
  for (const g of groups) {
    unique(g.members);
    if (!ids.has(g.target)) throw Error("Unbekanntes Ziel: " + g.target);
  }
  if (updated < asOf) throw Error("Stichtag nach Datenstand");
  for (const s of sources) {
    if (
      (s.from && s.from > asOf) ||
      (s.to && s.to < asOf) ||
      (s.version && s.version > s.retrieved) ||
      (s.published && s.published > s.retrieved) ||
      s.retrieved > updated
    )
      throw Error("Widersprüchliche Zeitangaben: " + s.id);
  }
  const references = [
    ...institutions.flatMap((i) => [
      i.identity,
      i.context,
      i.form?.evidence,
      i.seats?.evidence,
      i.function?.evidence,
      i.basis?.evidence,
      i.capital?.evidence,
      i.capitalBasis?.evidence,
    ]),
    ...relationships.flatMap((r) => [
      r.role?.evidence,
      r.capital?.evidence,
      r.quote?.evidence,
      r.note?.evidence,
      r.context,
    ]),
    ...groups.flatMap((g) => [g.breakdown, g.published.evidence]),
    ...coverage.map((c) => c.evidence),
  ];
  for (const ref of references.flat()) {
    if (!ref) continue;
    if (!sources.some((s) => s.id === ref.source))
      throw Error("Unbekannte Quelle: " + ref.source);
    if (
      (ref.asOf && ref.asOf !== asOf) ||
      (ref.from && ref.from > asOf) ||
      (ref.to && ref.to < asOf)
    )
      throw Error(
        "Widersprüchliche Zeitangaben: " + ref.source + " · " + ref.location,
      );
  }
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
};
export type Relationship = {
  id: string;
  source: string;
  target: string;
  kind:
    | InstitutionalRole
    | "Kapitalbeteiligung"
    | "Trägerschaft und Kapitalbeteiligung";
  bp: number | null;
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
function resolve(r: Snapshot["relationships"][number], base: bigint | null) {
  const cents = r.capital?.value ?? null;
  const published = r.quote?.value ?? null;
  const computed = quote(cents, base);
  if (computed !== null && published !== null && computed !== published)
    throw Error("Abweichung von der veröffentlichten Kapitalquote: " + r.id);
  const bp = computed ?? published;
  const hasCapital = cents !== null || published !== null;
  const kind: Relationship["kind"] | null = r.role?.value
    ? !hasCapital
      ? r.role.value
      : "Trägerschaft und Kapitalbeteiligung"
    : hasCapital
      ? "Kapitalbeteiligung"
      : null;
  return { ...r, kind, cents, bp };
}
export type Connection = ReturnType<typeof resolve>;

function capitalStructure(
  target: Pick<
    Snapshot["institutions"][number],
    "structure" | "capital" | "capitalBasis" | "id"
  >,
  incoming: Connection[],
  summaries: Snapshot["groups"],
) {
  const base = target.capital?.value ?? null;
  const basisLabel = target.capitalBasis
    ? (target.capitalBasis.value ?? "Kapital (Bezugsgröße offen)")
    : "Stammkapital";
  const rows = incoming.filter((r) => r.capital || r.quote);
  const status = target.structure;
  if (
    (status === "entfällt" || status === "nicht erfasst") &&
    (rows.length || target.capital)
  )
    throw Error("Widersprüchliche Kapitalstruktur: " + target.id);
  const known = rows.reduce((s, r) => s + (r.cents ?? 0n), 0n);
  if (base !== null && known > base)
    throw Error("Belegte Beträge übersteigen das " + basisLabel);
  const total = status === "vollständig" && rows.length ? sum(rows) : null;
  if (status === "vollständig" && !rows.length)
    throw Error("Kapitalbeteiligungen fehlen");
  if (base !== null && total !== null && total !== base)
    throw Error("Abweichung vom " + basisLabel);
  const groups = summaries.map((g) => {
    const members = rows.filter((r) => g.members.includes(r.source));
    if (members.length !== g.members.length)
      throw Error("Unbekanntes Gruppenmitglied: " + g.id);
    const cents = sum(members);
    const bp = quote(cents, base);
    if (bp !== null && g.published.value !== null && bp !== g.published.value)
      throw Error("Abweichung vom veröffentlichten Gruppenwert");
    return { ...g, members, cents, bp };
  });
  return {
    status,
    base,
    basisLabel,
    rows,
    total,
    known,
    complete: total !== null && base !== null,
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

export function loadAtlas(input: unknown) {
  const data = schema.parse(input);
  validate(data);
  const institutions = data.institutions.map((i) => ({
    ...i,
    name: i.identity.length ? i.name : null,
  }));
  const byId = new Map(institutions.map((i) => [i.id, i]));
  const connections = data.relationships.map((r) =>
    resolve(r, byId.get(r.target)!.capital?.value ?? null),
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
      return [
        i.id,
        {
          ...i,
          holders: received.filter((r) => r.role?.value === "Trägerschaft"),
          investments: sent.filter(
            (r) =>
              r.kind === "Kapitalbeteiligung" ||
              r.kind === "Trägerschaft und Kapitalbeteiligung",
          ),
          institutionalConnections: [...received, ...sent].filter(
            (r) => r.role?.value && r.role.value !== "Trägerschaft",
          ),
          sponsorships: sent.filter((r) => r.kind === "Trägerschaft"),
          pending: pending.get(i.id) ?? [],
          connections: neighbors.size,
          structure,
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
  const { asOf, updated, scope, gaps, sources, coverage } = data;
  return {
    asOf,
    updated,
    scope,
    gaps,
    sources,
    coverage,
    graph,
    profile,
    relationship,
    search,
  };
}
export type ProfileData = ReturnType<ReturnType<typeof loadAtlas>["profile"]>;

/** An ordered collection of verified data stands. A later entry supersedes
 * an earlier entry with the same Stichtag and Recherchestand. */
export function loadAtlasVersions(
  entries: { id: string; snapshot: unknown }[],
) {
  unique(entries.map((entry) => entry.id));
  const versions = new Map(
    entries.map(({ id, snapshot }) => [id, loadAtlas(snapshot)]),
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
  coverage,
});
const fragmentSchema = rawSnapshot.partial();
function mergeRecords<T extends { id: string }>(...lists: T[][]) {
  const records = new Map<string, T>();
  for (const list of lists) unique(list.map((item) => item.id));
  for (const item of lists.flat()) {
    const existing = records.get(item.id);
    if (existing && JSON.stringify(existing) !== JSON.stringify(item))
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
