// A shared holder, an intermediate company, two banks and an isolated institution.
const evidence = [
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
