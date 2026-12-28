import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { atlas } from "../src/model.ts";
import { evidence, snapshotOf, type Stake } from "./example.ts";

const role = (value: string) => ({ value, evidence });
/** A member of a Verband with the share laid down for it, if any. */
const member = (source: string, target: string, share?: number | string) => ({
  id: source + "-" + target,
  source,
  target,
  role: role("Mitgliedschaft"),
  ...(share === undefined
    ? {}
    : { associationShare: { value: share, evidence } }),
});
const holder = (source: string, target: string, sole = false) => ({
  id: source + "-" + target,
  source,
  target,
  role: role("Trägerschaft"),
  ...(sole ? { soleHolder: true } : {}),
});
/** "Verband …" and "Zweckverband" are Verbände, "Kreis …" and "Stadt …" are Kommunen. No capital is recorded beside the stakes. */
function network(
  relationships: object[],
  stakes: Stake[] = [],
  structure: Record<string, string> = {},
  institution: Record<string, object> = {},
) {
  const data = snapshotOf(stakes, { relationships, structure, institution });
  const kinds = {
    Verband: "Verband",
    Zweckverband: "Verband",
    Kreis: "Kommune",
    Stadt: "Kommune",
  };
  for (const i of data.institutions) {
    i.kind = kinds[i.id.split(" ")[0] as keyof typeof kinds] ?? i.kind;
    if (!structure[i.id] && !stakes.some(([, target]) => target === i.id))
      i.structure = "nicht erfasst";
  }
  return loadAtlas(data);
}

test("Der Verbandsanteil gilt über die alleinige Trägerschaft auch an der Sparkasse", () => {
  const share = network([
    member("Kreis", "Verband", 6000),
    member("Stadt", "Verband", 4000),
    holder("Verband", "Bank", true),
  ]).capitalShare("Kreis", "Bank");
  assert.equal(share.total.bp, 6000);
  // Laid down in the statutes, so nothing about it is rounded.
  assert.equal(share.total.exact, true);
  assert.equal(share.direct.state, "nicht erfasst");
  assert.deepEqual(
    share.paths.map((p) => p.steps.map((s) => [s.basis, s.share.bp])),
    [
      [
        ["Verbandsanteil", 6000],
        ["Alleinige Trägerschaft", 10000],
      ],
    ],
  );
});

test("Ein als Bruch festgelegter Anteil rechnet genau und muss sich mit den übrigen zu 1 ergänzen", () => {
  const shares = ["7/18", "6/18", "4/18", "1/18"].map((share, i) =>
    member("Mitglied " + i, "Verband", share),
  );
  const atlas = network([...shares, holder("Verband", "Bank", true)]);
  const { total } = atlas.capitalShare("Mitglied 0", "Bank");
  assert.deepEqual(total.value, { numerator: 7n, denominator: 18n });
  assert.equal(total.bp, 3889);
  assert.equal(total.exact, true);
  assert.equal(atlas.relationship("Mitglied 0-Verband").associationBp, 3889);
  assert.equal(atlas.relationship("Mitglied 0-Verband").bp, null);
  assert.throws(
    () => network(shares.slice(1)),
    /Verbandsanteile ergeben nicht 100 %.*structure: "teilweise"/,
  );
  assert.throws(
    () => network([...shares, member("Weiteres", "Verband", 1)]),
    /Verbandsanteile ergeben nicht 100 %/,
  );
  // Members that are not recorded yet have to be announced.
  const partial = network(shares.slice(1), [], { Verband: "teilweise" });
  assert.equal(partial.profile("Verband").association?.complete, false);
});

test("Ein fehlender Verbandsanteil hält das Ergebnis offen, nichts wird aufgeteilt", () => {
  const missing = [
    member("Stadt", "Verband"),
    member("Stadt", "Verband", null!),
    {
      ...member("Stadt", "Verband"),
      associationShare: { value: 4000, evidence: [] },
    },
  ];
  for (const open of missing) {
    const { capitalShare } = network([
      member("Kreis", "Verband", 6000),
      open,
      holder("Verband", "Bank", true),
    ]);
    const share = capitalShare("Stadt", "Bank");
    assert.equal(share.total.state, "offen");
    assert.equal(share.known.state, "nicht erfasst");
    assert.deepEqual(share.open, [
      { reason: "offene Quote", connection: "Stadt-Verband" },
    ]);
    assert.deepEqual(share.incomplete, ["Verband"]);
    assert.equal(capitalShare("Kreis", "Bank").total.bp, 6000);
  }
});

test("Mitgliedschaften ohne jeden Verbandsanteil bleiben außerhalb der Kette", () => {
  const { capitalShare, capitalNet } = network([
    member("Kreis", "Verband"),
    member("Stadt", "Verband"),
    holder("Verband", "Bank", true),
    member("Bank", "Verband B"),
  ]);
  const share = capitalShare("Kreis", "Bank");
  assert.equal(share.total.state, "nicht erfasst");
  assert.deepEqual(
    share.institutional.paths.map((p) => p.map((r) => r.id)),
    [["Kreis-Verband", "Verband-Bank"]],
  );
  assert.deepEqual(capitalNet("Kreis").stakes, []);
  assert.deepEqual(
    capitalNet("Bank").stakes.map((s) => [s.source, s.share.total.bp]),
    [["Verband", 10000]],
  );
});

test("Hält ein Verband selbst Kapital, rechnet die Kette dort mit der Kapitalquote weiter", () => {
  const { capitalShare } = network(
    [
      member("Sparkasse A", "Verband", "1/3"),
      member("Sparkasse B", "Verband", "2/3"),
      // Without a share beside complete ones.
      member("Zweckverband", "Verband"),
      holder("Kreis", "Sparkasse A", true),
    ],
    [["Verband", "Landesbank", "30/100"]],
  );
  const share = capitalShare("Kreis", "Landesbank");
  assert.deepEqual(share.total.value, { numerator: 1n, denominator: 10n });
  assert.deepEqual(
    share.paths[0].steps.map((s) => s.basis),
    ["Alleinige Trägerschaft", "Verbandsanteil", "Kapitalquote"],
  );
  assert.equal(
    capitalShare("Zweckverband", "Landesbank").total.state,
    "nicht erfasst",
  );
});

test("Trägerschaft und Kapitalquote zählen nie doppelt, mehrere Träger ergeben keinen Prozentwert", () => {
  const { capitalShare } = network(
    [
      {
        ...holder("Land", "Bank", true),
        capital: { value: "40", evidence },
      },
    ],
    [["Rest", "Bank", "60/100"]],
  );
  const share = capitalShare("Land", "Bank");
  assert.equal(share.total.bp, 4000);
  assert.equal(share.paths.length, 1);
  const several = network([holder("Land", "Bank"), holder("Verband", "Bank")]);
  assert.equal(
    several.capitalShare("Land", "Bank").total.state,
    "nicht erfasst",
  );
  // A single recorded holder is not proven to be the only one.
  const single = network([holder("Land", "Bank")]);
  assert.equal(
    single.capitalShare("Land", "Bank").total.state,
    "nicht erfasst",
  );
});

test("Vollständige Verbandsanteile lassen keine Lücke, institutionelle Wege wiederholen die Kette nicht", () => {
  const share = network([
    member("Kreis", "Verband", 6000),
    member("Stadt", "Verband", 4000),
    holder("Verband", "Bank", true),
  ]).capitalShare("Kreis", "Bank");
  assert.deepEqual(share.incomplete, []);
  assert.deepEqual(share.institutional.paths, []);
});

test("Ausgeblendete Beziehungsarten zählen auch im Netz der mittelbaren Beteiligungen nicht mit", () => {
  const { capitalNet } = network(
    [
      member("Kreis", "Zweckverband", 6000),
      member("Stadt", "Zweckverband", 4000),
      holder("Zweckverband", "Bank", true),
    ],
    [],
    {},
    { Zweckverband: { type: "Sparkassenzweckverband" } },
  );
  const holders = (hidden?: string[]) =>
    capitalNet("Bank", hidden).stakes.map((s) => s.source);
  assert.deepEqual(holders(), ["Kreis", "Stadt"]);
  assert.deepEqual(holders(["Kapitalbeteiligung"]), holders());
  assert.deepEqual(holders(["Mitgliedschaft"]), ["Zweckverband"]);
  assert.deepEqual(holders(["Trägerschaft"]), []);
});

test("Verbandsanteil und alleinige Trägerschaft werden nur widerspruchsfrei angenommen", () => {
  const load =
    (...relationships: object[]) =>
    () =>
      network(relationships);
  assert.throws(
    load({
      ...holder("A", "Verband"),
      associationShare: { value: 1, evidence },
    }),
    /ohne Mitgliedschaft/,
  );
  assert.throws(load(member("A", "Bank", 10000)), /an einem anderen Ziel/);
  assert.throws(
    () => network([member("A", "Verband", 10000)], [["B", "Verband", "1.00"]]),
    /neben Kapitalbeteiligung/,
  );
  assert.throws(load(member("A", "Verband", "3/2")), /nicht 100 %/);
  assert.throws(
    load(holder("A", "Bank", true), holder("B", "Bank")),
    /Weiterer oder ungeklärter Träger/,
  );
  assert.throws(
    load(holder("A", "Bank", true), {
      ...holder("B", "Bank"),
      role: { value: "Trägerschaft", evidence: [] },
    }),
    /Weiterer oder ungeklärter Träger/,
  );
  assert.throws(
    load({ ...member("A", "Verband"), soleHolder: true }),
    /ohne belegte Trägerschaft/,
  );
});

test("Festgelegte Anteile am Zweckverband reichen bis zur Sparkasse", () => {
  for (const [name, members] of [
    ["aurich-norden", { "landkreis-aurich": 8678, "stadt-norden": 1322 }],
    ["lueneburg", { "landkreis-lueneburg": 6000, "stadt-lueneburg": 4000 }],
    [
      "rotenburg-osterholz",
      { "landkreis-rotenburg": 5900, "landkreis-osterholz": 4100 },
    ],
    ["emsland", { "landkreis-emsland": 8800, "stadt-papenburg": 1200 }],
    [
      "leerwittmund",
      {
        "landkreis-leer": 3889,
        "landkreis-wittmund": 3333,
        "stadt-leer": 2222,
        "stadt-weener": 556,
      },
    ],
    [
      "hildesheim-goslar-peine",
      {
        "landkreis-hildesheim": 2950,
        "stadt-hildesheim": 2950,
        "landkreis-peine": 2100,
        "landkreis-goslar": 1130,
        "stadt-goslar": 870,
      },
    ],
    [
      "schaumburg",
      {
        "landkreis-schaumburg": 5400,
        "stadt-rinteln": 1600,
        "stadt-bueckeburg": 1200,
        "stadt-stadthagen": 1200,
        "stadt-obernkirchen": 600,
      },
    ],
    [
      "osterode",
      {
        "landkreis-goettingen": 4000,
        "stadt-osterode": 3000,
        "stadt-bad-lauterberg": 2000,
        "stadt-bad-sachsa": 1000,
      },
    ],
    ["duderstadt", { "landkreis-goettingen": 5000, "stadt-duderstadt": 5000 }],
  ] as const) {
    const zv = "zv-sparkasse-" + name;
    assert.equal(atlas.profile(zv).association?.complete, true);
    for (const [member, bp] of Object.entries(members)) {
      const r = atlas.relationship(member + "-" + zv);
      assert.equal(r.associationBp, bp);
      assert.match(r.associationShare!.evidence[0].location, /^§ 2 Abs\. 3 /);
      const { total } = atlas.capitalShare(member, "sparkasse-" + name);
      assert.equal(total.bp, bp);
      assert.equal(total.exact, true);
    }
  }
});

test("Nur wo die Belege einen einzigen Träger nennen, zählt die Trägerschaft als 100 %", () => {
  const total = (source: string, target: string) =>
    atlas.capitalShare(source, target).total;
  assert.equal(total("landkreis-verden", "kreissparkasse-verden").bp, 10000);
  assert.equal(
    total("zv-sparkasse-scheessel", "sparkasse-scheessel").state,
    "nicht erfasst",
  );
  // An unselbstständige Einheit has no shares.
  assert.equal(total("bsk1818", "berliner-sparkasse").state, "nicht erfasst");
});

test("Fehlt die geltende Verbandsordnung, bleibt der Anteil der Mitglieder offen", () => {
  const share = atlas.capitalShare("stadt-goettingen", "sparkasse-goettingen");
  assert.equal(share.total.state, "offen");
  assert.equal(share.total.bp, null);
  const { total } = atlas.capitalShare(
    "zv-sparkasse-goettingen",
    "sparkasse-goettingen",
  );
  assert.equal(total.bp, 10000);
});

test("Gerundete Verbandsanteile dürfen nur um die gerundete Stelle von 100 % abweichen", () => {
  const share = atlas.capitalShare(
    "stadt-oldenburg",
    "landessparkasse-oldenburg",
  ).total;
  assert.equal(share.bp, 1989);
  assert.equal(share.exact, false);
  const members = atlas.graph.relationships.filter(
    (r) => r.target === "zv-sparkasse-oldenburg" && r.associationBp,
  );
  assert.equal(
    members.reduce((sum, r) => sum + r.associationBp!, 0),
    9999,
  );
  assert.equal(
    atlas.profile("zv-sparkasse-oldenburg").association?.complete,
    true,
  );
  const printed = (bps: number[]) =>
    bps.map((bp, i) => ({
      ...member("Mitglied " + i, "Verband", bp),
      roundedShare: true,
    }));
  assert.doesNotThrow(() => network(printed([3333, 3333, 3333])));
  assert.throws(
    () => network(printed([3333, 3333, 3332])),
    /Verbandsanteile ergeben nicht 100 %/,
  );
});

test("Bei 33,3 % je Mitglied gilt die gedruckte Nachkommastelle auch auf dem Weg zur Sparkasse", () => {
  const members = ["Kreis", "Stadt A", "Stadt B"].map((name) => ({
    ...member(name, "Verband", 3330),
    roundedShare: true,
    quotePrecision: 10,
  }));
  const atlas = network([...members, holder("Verband", "Bank", true)]);
  assert.equal(atlas.profile("Verband").association?.complete, true);
  const share = atlas.capitalShare("Kreis", "Bank").total;
  assert.equal(share.bp, 3330);
  assert.deepEqual(share.range, { from: 3325, to: 3335 });
});
