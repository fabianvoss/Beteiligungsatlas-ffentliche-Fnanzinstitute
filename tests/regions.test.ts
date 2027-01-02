import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, regionalOverview } from "../src/model.ts";

import { loadRegionalOverview } from "../src/regions.ts";
import { loadAtlas } from "../src/atlas.ts";
import { bundExample } from "./example.ts";
import countries from "../data/universe/laender-2025-12-31.json" with { type: "json" };
import institutes from "../data/universe/landesbanken-regionalverbaende-2025-12-31.json" with { type: "json" };

// The Länder in the preamble of the Grundgesetz are the independent reference.
test("Der Länderabgleich erschließt alle 16 Länder und dieselben Rechtsträger des Beziehungsnetzes", () => {
  assert.deepEqual(
    regionalOverview?.regions.map((r) => r.id),
    [
      "bw",
      "by",
      "be",
      "bb",
      "hb",
      "hh",
      "he",
      "mv",
      "ni",
      "nw",
      "rp",
      "sl",
      "sn",
      "st",
      "sh",
      "th",
    ],
  );
  assert.equal(
    atlas.graph.institutions.filter((i) => i.kind === "Land").length,
    16,
  );
  for (const region of regionalOverview!.regions) {
    assert.equal(atlas.profile(region.id).kind, "Land");
    assert.ok(atlas.profile(region.id).identity.length);
  }
  const regionsOf = (id: string) =>
    regionalOverview!.regions
      .filter((r) => r.associations.some((a) => a.id === id))
      .map((r) => r.id);
  assert.deepEqual(regionsOf("helaba"), ["bb", "he", "nw", "th"]);
  assert.deepEqual(regionsOf("osv"), ["bb", "mv", "sn", "st"]);
  assert.deepEqual(regionsOf("hsgv"), ["hb", "hh"]);
  assert.equal(
    atlas.graph.institutions.filter((i) => i.id === "helaba").length,
    1,
  );
  assert.equal(
    atlas.graph.relationships.some(
      (r) => r.source === "bb" && r.target === "helaba",
    ),
    false,
  );
});

test("Ein zusätzlicher Bund lässt die Grundgesamtheit der 16 Länder unverändert", () => {
  const federal = loadAtlas(bundExample());
  const bund = federal.profile("bund");
  const withBund = {
    ...atlas,
    graph: {
      ...atlas.graph,
      institutions: [...atlas.graph.institutions, bund],
    },
    profile: (id: string) => (id === bund.id ? bund : atlas.profile(id)),
  };
  assert.deepEqual(
    loadRegionalOverview(withBund, countries, institutes),
    regionalOverview,
  );
});

test("Grundgesamtheiten und fachliche Abdeckung bleiben getrennt prüfbar", () => {
  const overview = regionalOverview!;
  assert.deepEqual(
    overview.groups.map(({ found, expected }) => [found, expected]),
    [
      [5, 5],
      [12, 12],
    ],
  );
  assert.deepEqual(overview.groups[0].entries.map((e) => e.id).sort(), [
    "bayernlb",
    "helaba",
    "lbbw",
    "nordlb",
    "saarlb",
  ]);
  assert.ok(
    overview.groups[0].boundaries.some(
      (e) => e.id === "bsk1818" && e.status === "erfasst",
    ),
  );
  assert.deepEqual(overview.groups[1].entries.map((e) => e.id).sort(), [
    "bsk1818",
    "hsgv",
    "osv",
    "rsgv",
    "sgvht",
    "sgvsh",
    "svb",
    "svbw",
    "svn",
    "svrp",
    "svsaar",
    "svwl",
  ]);
  for (const r of overview.regions) {
    assert.ok(
      r.coverage.some((row) => row.status === "geprüft" && row.universe),
    );
    assert.ok(r.coverage.some((row) => row.status === "teilweise erfasst"));
    assert.ok(
      r.coverage.some(
        (row) =>
          row.status === "offen" && row.relationship.includes("Organrechte"),
      ),
    );
    assert.ok(
      r.coverage.some(
        (row) =>
          row.status === "offen" && row.relationship === "Institutssicherung",
      ),
    );
  }
  const saar = overview.regions.find((r) => r.id === "sl")!;
  assert.ok(
    saar.coverage.some(
      (row) =>
        row.institutions?.includes("saarlb") &&
        row.relationship === "Unmittelbare Kapitalbeteiligung" &&
        row.status === "teilweise erfasst",
    ),
  );
  const bremen = overview.regions.find((r) => r.id === "hb")!;
  assert.ok(bremen.bankGap);
  assert.ok(
    bremen.coverage.some(
      (row) =>
        row.region === "Bremen" &&
        row.relationship === "Zentralbankfunktion" &&
        row.status === "offen",
    ),
  );
  const brandenburg = overview.regions.find((r) => r.id === "bb")!;
  assert.ok(
    !brandenburg.coverage.some(
      (row) =>
        row.region === "Sachsen" &&
        row.relationship === "Mitgliedschaft und Zentralbankfunktion",
    ),
  );
});

test("Der Länderabgleich verwirft fehlende Verbandsfunktionen, doppelte Identitäten und Belege ohne Quelle", () => {
  const missing = structuredClone(countries);
  const nrw = missing.regions.find((r) => r.id === "nw")!;
  nrw.associations = nrw.associations.filter((a) => a.id !== "svwl");
  assert.throws(
    () => loadRegionalOverview(atlas, missing, institutes),
    /fehlend svwl/,
  );
  const duplicated = structuredClone(countries);
  duplicated.regions[1].id = duplicated.regions[0].id;
  assert.throws(
    () => loadRegionalOverview(atlas, duplicated, institutes),
    /Doppelte Kennung/,
  );
  const invalid = structuredClone(countries);
  invalid.regions[0].associations[0].evidence[0].source = "unbekannt";
  assert.throws(
    () => loadRegionalOverview(atlas, invalid, institutes),
    /Quelle des Länderabgleichs/,
  );
  const next = new Date(atlas.updated + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  const expired = { ...countries, checked: next.toISOString().slice(0, 10) };
  assert.throws(
    () => loadRegionalOverview(atlas, expired, institutes),
    /Prüfzeitpunkt/,
  );
});
