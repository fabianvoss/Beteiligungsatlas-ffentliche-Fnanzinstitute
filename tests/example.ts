// A shared holder, an intermediate company, two banks and an isolated institution.
export const evidence = [
  { source: "register", location: "Tabelle 1", extract: "Beispieldaten" },
];
const amount = (value: string) => ({ value, evidence });
const institution = (id: string, kind: string, capital?: string) => ({
  id,
  short: id,
  name: id,
  kind,
  identity: evidence,
  ...(capital
    ? { capital: amount(capital), structure: "vollständig" }
    : { structure: "nicht erfasst" }),
});
const stake = (source: string, target: string, cents: string) => ({
  id: source + "-" + target,
  source,
  target,
  capital: amount(cents),
});
export const example = {
  version: 2,
  asOf: "2025-12-31",
  updated: "2026-01-02",
  scope: "Beispiel",
  gaps: "Testbestand",
  sources: [
    {
      id: "register",
      title: "Testregister",
      url: "https://example.org/",
      publisher: "Test",
      version: null,
      published: null,
      retrieved: "2026-01-01",
      from: null,
      to: null,
    },
  ],
  institutions: [
    institution("Land", "Land"),
    institution("Holding", "Gesellschaft", "10000"),
    institution("Bank A", "Bank", "40000"),
    institution("Bank B", "Bank", "20000"),
    institution("Verband", "Verband"),
  ],
  relationships: [
    stake("Land", "Holding", "10000"),
    stake("Holding", "Bank A", "30000"),
    stake("Land", "Bank A", "10000"),
    stake("Holding", "Bank B", "20000"),
  ],
  groups: [],
};

export function partialExample() {
  const data = structuredClone(example);
  data.institutions.find((i) => i.id === "Bank A")!.structure = "teilweise";
  const pending = data.relationships.find((r) => r.id === "Land-Bank A")!;
  pending.capital = { ...pending.capital, evidence: [] };
  Object.assign(pending, { role: { value: "Trägerschaft", evidence } });
  return data;
}

export function bundExample() {
  const data = structuredClone(example);
  data.institutions.push({
    ...institution("bund", "Bund"),
    short: "Bund",
    name: "Bundesrepublik Deutschland",
  });
  const holding = data.relationships.find((r) => r.id === "Holding-Bank A")!;
  Object.assign(holding, stake("bund", "Bank A", "30000"));
  return data;
}

/** Percentages with two decimals become published quotes, "a/b" becomes an exact amount of b. */
export type Stake = [source: string, target: string, share: string | null];
export function snapshotOf(
  stakes: Stake[],
  extra: {
    relationships?: object[];
    groups?: object[];
    structure?: Record<string, string>;
    institution?: Record<string, object>;
  } = {},
) {
  const ids = [
    ...new Set([
      ...stakes.flatMap(([source, target]) => [source, target]),
      ...(extra.relationships ?? []).flatMap((r) => {
        const { source, target } = r as { source: string; target: string };
        return [source, target];
      }),
    ]),
  ];
  const base = (id: string) =>
    stakes
      .find(([, target, share]) => target === id && share?.includes("/"))?.[2]
      ?.split("/")[1];
  return {
    ...example,
    institutions: ids.map((id) => ({
      id,
      short: id,
      name: id,
      kind: "Gesellschaft",
      identity: evidence,
      structure: extra.structure?.[id] ?? "teilweise",
      ...(base(id) ? { capital: { value: base(id), evidence } } : {}),
      ...extra.institution?.[id],
    })),
    relationships: [
      ...stakes.map(([source, target, share]) => ({
        id: source + "-" + target,
        source,
        target,
        ...(share === null
          ? { capitalParticipation: { value: true, evidence } }
          : share.includes("/")
            ? { capital: { value: share.split("/")[0], evidence } }
            : { quote: { value: Math.round(Number(share) * 100), evidence } }),
      })),
      ...(extra.relationships ?? []),
    ],
    groups: extra.groups ?? [],
  };
}

export const groupValue = (
  id: string,
  members: string[],
  bp: number,
  target = "C",
  quotePrecision = 1,
) => ({
  id,
  short: id,
  target,
  members,
  published: { value: bp, evidence },
  quotePrecision,
});

/** A quote of unproven extent carries no evidence for that, it states a gap. */
export const combinedStake = (
  source: string,
  target: string,
  bp: number,
  value: "ungeklärt" | "zugerechnete Anteile",
) => ({
  relationships: [
    {
      id: source + "-" + target,
      source,
      target,
      quote: { value: bp, evidence },
      combined: value === "ungeklärt" ? { value } : { value, evidence },
    },
  ],
});
