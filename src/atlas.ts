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
const schema = z.strictObject({
  version: z.literal(1),
  asOf: date,
  updated: date,
  scope: text,
  gaps: text,
  sources: z.array(source),
  bank: z.strictObject({
    ...entity,
    name: text,
    identity: evidence,
    context: evidence,
    form: fact(text),
    seats: fact(text),
    function: fact(text),
    basis: fact(text),
    capital: money,
  }),
  holders: z
    .array(
      z.strictObject({
        ...entity,
        name: text,
        kind: z.enum(["Land", "Verband", "Gesellschaft"]),
        aliases: z.array(text),
        target: text,
        role: fact(z.literal("Trägerschaft")),
        capital: money,
        note: fact(text),
        context: evidence,
        open: text,
      }),
    )
    .min(1),
  group: z.strictObject({
    ...entity,
    label: text,
    breakdown: evidence,
    members: z.array(text).min(2),
    published: fact(z.int().min(0).max(10000)),
  }),
});
type Snapshot = z.output<typeof schema>;
type Amount = { cents: bigint | null };
function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length)
    throw Error("Doppelte Kennung: " + ids.join(", "));
}

function profileFields(bank: Snapshot["bank"]) {
  return [
    ["Rechtsform", bank.form],
    ["Sitz", bank.seats],
    ["Funktion", bank.function],
    ["Rechtsgrundlagen", bank.basis],
  ] as const;
}

function validate(data: Snapshot) {
  const { bank, holders, sources, group, asOf, updated } = data;
  unique([bank.id, group.id, ...holders.map((h) => h.id)]);
  unique(holders.map((h) => h.name));
  unique(group.members);
  unique(sources.map((s) => s.id));
  if (
    holders.some((h) => h.target !== bank.id) ||
    group.members.some((id) => !holders.some((h) => h.id === id))
  )
    throw Error("Unbekannter Rechtsträger");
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
    bank.identity,
    bank.context,
    ...profileFields(bank).map(([, field]) => field.evidence),
    bank.capital.evidence,
    group.published.evidence,
    group.breakdown,
    ...holders.flatMap((h) => [
      h.role.evidence,
      h.capital.evidence,
      h.note.evidence,
      h.context,
    ]),
  ];
  for (const ref of references.flat()) {
    if (!sources.some((s) => s.id === ref.source))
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
  kind: "Land" | "Gesellschaft" | "Verband" | "Bank";
};
export type Relationship = {
  id: string;
  source: string;
  target: string;
  kind:
    | "Trägerschaft"
    | "Kapitalbeteiligung"
    | "Trägerschaft und Kapitalbeteiligung";
  bp: number | null;
};
export type Graph = {
  institutions: Institution[];
  relationships: Relationship[];
};

export function loadAtlas(input: unknown) {
  const data = schema.parse(input);
  validate(data);
  const { bank, group, holders } = data;
  const profile = { ...bank, name: bank.identity.length ? bank.name : null };
  const base = profile.capital.value;
  function row(
    { id, short }: { id: string; short: string },
    cents: bigint | null,
  ) {
    const bp =
      cents === null || base === null
        ? null
        : Number((cents * 10000n + base / 2n) / base);
    return { id, short, cents, bp };
  }
  const singles = holders.map((h) => row(h, h.capital.value));
  const members = singles.filter((r) => group.members.includes(r.id));
  const combined = row(group, sum(members));
  const total = sum(singles);
  const known = singles.reduce(
    (subtotal, row) => subtotal + (row.cents ?? 0n),
    0n,
  );
  if (base !== null && known > base)
    throw Error("Belegte Beträge übersteigen das Stammkapital");
  if (base !== null && total !== null && total !== base)
    throw Error("Abweichung vom Stammkapital");
  if (
    combined.bp !== null &&
    group.published.value !== null &&
    combined.bp !== group.published.value
  )
    throw Error("Abweichung vom veröffentlichten Gruppenwert");
  function capital(grouped: boolean) {
    const rows = grouped
      ? [combined, ...singles.filter((r) => !members.includes(r))]
      : singles;
    return { rows, total: sum(rows) };
  }
  function search(term: string) {
    const normalize = (s: string) =>
      s.toLowerCase().replace(/[^a-zäöüß0-9]/g, "");
    const query = normalize(term);
    if (!query) return [];
    return [profile, ...holders]
      .flatMap((institution) => {
        const labels = [
          institution.short,
          institution.name,
          ...("aliases" in institution ? institution.aliases : []),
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
  const quotes = new Map(singles.map((r) => [r.id, r.bp]));
  const graph: Graph = {
    institutions: [
      { id: bank.id, short: bank.short, kind: "Bank" },
      ...holders.map(({ id, short, kind }) => ({ id, short, kind })),
    ],
    relationships: [],
  };
  for (const { id, target, role, capital } of holders) {
    if (!role.value && capital.value === null) continue;
    graph.relationships.push({
      id,
      source: id,
      target,
      bp: quotes.get(id)!,
      kind: !role.value
        ? "Kapitalbeteiligung"
        : capital.value === null
          ? "Trägerschaft"
          : "Trägerschaft und Kapitalbeteiligung",
    });
  }
  const fields = profileFields(bank);
  return {
    ...data,
    bank: profile,
    graph,
    holderCount: holders.filter((h) => h.role.value).length,
    capital,
    profile,
    fields,
    combined,
    members,
    search,
  };
}
