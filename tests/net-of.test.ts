import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { netOf } from "../src/net-of.ts";
import { atlas } from "../src/model.ts";
import { evidence, snapshotOf } from "./example.ts";

test("Der belegte Teil und die offene Quote stehen mit ihrer Bezugsrichtung im Netz", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["Land", "Bank", "30/100"],
        ["Land", "Holding", null],
        ["Holding", "Bank", "20/100"],
        ["Verein", "Bank", null],
        ["Bank", "Tochter", "100/100"],
        ["Tochter", "Enkel", "100/100"],
      ],
      {
        institution: { Land: { kind: "Land" } },
        structure: { Tochter: "vollständig", Enkel: "vollständig" },
      },
    ),
  );
  const { owners, lines } = netOf(atlas, "Bank", "assets");
  const land = owners.find(({ id }) => id === "Land")!;
  const verein = owners.find(({ id }) => id === "Verein")!;
  assert.equal(land.figure, "mindestens 30,00 %");
  assert.equal(land.share, 30);
  assert.equal(verein.figure, "offen");
  assert.equal(verein.share, null);
  assert.equal(land.target, "Bank");
  assert.ok("stake" in land.opens);
  assert.equal(land.opens.stake.source, "Land");
  assert.equal(
    lines.find(({ source }) => source === "Land")?.before,
    "mindestens",
  );
});

test("Das unmittelbare Netz trennt Mitglieder, Trägerschaft und weitere Beziehungen", () => {
  const role = (source: string, value: string) => ({
    id: source + "-Verband",
    source,
    target: "Verband",
    role: { value, evidence },
  });
  const atlas = loadAtlas(
    snapshotOf([], {
      institution: { Verband: { kind: "Verband" } },
      relationships: [
        role("Träger", "Trägerschaft"),
        role("Mitglied", "Mitgliedschaft"),
        role("Treugeber", "Treuhand"),
      ],
    }),
  );
  for (const sight of ["direct", "influence", "assets"] as const) {
    const net = netOf(atlas, "Verband", sight);
    assert.deepEqual(
      net.owners.map(({ id }) => id),
      ["Träger"],
    );
    assert.deepEqual(
      net.members.map(({ id }) => id),
      ["Mitglied"],
    );
    assert.deepEqual(
      net.other.map(({ id }) => id),
      ["Treugeber"],
    );
    assert.deepEqual(net.members[0]?.opens, {
      relationship: "Mitglied-Verband",
    });
    assert.equal(net.calculated, undefined);
    assert.equal(net.lines.length, 3);
  }
});

test("Im berechneten Netz bleibt die Trägerschaft neben der Kette zugänglich", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["Versicherer", "Tochter", "100/100"],
        ["Tochter", "Enkel", "100/100"],
      ],
      {
        relationships: [
          {
            id: "Traeger-Versicherer",
            source: "Traeger",
            target: "Versicherer",
            role: { value: "Trägerschaft", evidence },
          },
        ],
      },
    ),
  );
  const net = netOf(atlas, "Versicherer", "assets");
  assert.deepEqual(
    net.owners.map(({ id, figure, opens }) => [id, figure, opens]),
    [["Traeger", "offen", { relationship: "Traeger-Versicherer" }]],
  );
  assert.equal(
    net.holdings.find(({ id }) => id === "Enkel")?.line,
    "gestrichelt",
  );
});

test("Treuhand im Helaba-Kreis und der SVB-Klassenrest bleiben an der richtigen Zeile", () => {
  const helaba = netOf(atlas, "helaba", "assets");
  const fund = helaba.owners.find(
    ({ id }) => id === "sparkassenstuetzungsfonds",
  )!;
  assert.equal(fund.figure, "4,45 %");
  assert.ok("stake" in fund.opens);
  assert.equal(fund.opens.stake.source, "sparkassenstuetzungsfonds");
  assert.ok(!helaba.owners.some(({ id }) => id === "gamma" || id === "helaba"));

  const vkb = netOf(atlas, "vkb", "assets");
  const svb = vkb.owners.find(({ id }) => id === "svb")!;
  assert.equal(svb.unknown, 11.75);
  assert.match(svb.figure, /Halter nicht bekannt/);
  const ownClasses = netOf(atlas, "svb", "assets").context?.unknownOwnerClasses;
  assert.deepEqual(
    ownClasses?.map(({ name }) => name),
    ["Stammkapital I", "Stammkapital II"],
  );
});
