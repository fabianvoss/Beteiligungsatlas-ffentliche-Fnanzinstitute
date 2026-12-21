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
const evidence = z
  .array(z.strictObject({ source: text, location: text, extract: text }))
  .default([]);
export type Evidence = z.output<typeof evidence>;
function fact<T>(value: z.ZodType<T>) {
  return z
    .strictObject({ value, evidence })
    .transform((f) => ({ ...f, value: f.evidence.length ? f.value : null }));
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
});
const role = z.enum([
  "Trägerschaft",
  "Mitgliedschaft",
  "Zentralbankfunktion",
  "Organisatorische Zuordnung",
  "Treuhand",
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
});
type Snapshot = z.output<typeof schema>;
type Amount = { cents: bigint | null };
function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length)
    throw Error("Doppelte Kennung: " + ids.join(", "));
}

function validate(data: Snapshot) {
  const { institutions, relationships, groups, sources, asOf, updated } = data;
  unique([...institutions, ...groups, ...relationships].map((i) => i.id));
  unique(sources.map((s) => s.id));
  unique(relationships.map((r) => JSON.stringify([r.source, r.target])));
  const ids = new Set(institutions.map((i) => i.id));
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
    ]),
    ...relationships.flatMap((r) => [
      r.role?.evidence,
      r.capital?.evidence,
      r.quote?.evidence,
      r.note?.evidence,
      r.context,
    ]),
    ...groups.flatMap((g) => [g.breakdown, g.published.evidence]),
  ];
  for (const ref of references.flat()) {
    if (ref && !sources.some((s) => s.id === ref.source))
      throw Error("Unbekannte Quelle: " + ref.source);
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
    "structure" | "capital" | "id"
  >,
  incoming: Connection[],
  summaries: Snapshot["groups"],
) {
  const base = target.capital?.value ?? null;
  const rows = incoming.filter((r) => r.capital || r.quote);
  const status = target.structure;
  if (
    (status === "entfällt" || status === "nicht erfasst") &&
    (rows.length || target.capital)
  )
    throw Error("Widersprüchliche Kapitalstruktur: " + target.id);
  const known = rows.reduce((s, r) => s + (r.cents ?? 0n), 0n);
  if (base !== null && known > base)
    throw Error("Belegte Beträge übersteigen das Stammkapital");
  const total = status === "vollständig" && rows.length ? sum(rows) : null;
  if (status === "vollständig" && !rows.length)
    throw Error("Kapitalbeteiligungen fehlen");
  if (base !== null && total !== null && total !== base)
    throw Error("Abweichung vom Stammkapital");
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
  const { asOf, updated, scope, gaps, sources } = data;
  return {
    asOf,
    updated,
    scope,
    gaps,
    sources,
    graph,
    profile,
    relationship,
    search,
  };
}
export type ProfileData = ReturnType<ReturnType<typeof loadAtlas>["profile"]>;
