import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { composeSnapshot, loadAtlas } from "../src/atlas.ts";
import { atlas, reference } from "../src/model.ts";
import { evidence, example } from "./example.ts";
// Select the relevant researched source package, independently of the model under test.
const versichererLbs = existsSync(
  new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
);
const verbundunternehmen = existsSync(
  new URL("../data/verbundunternehmen-2025-12-31.json", import.meta.url),
);

// Gemeindeverzeichnis des Statistischen Bundesamts, Gebietsstand 31.12.2025.

test("Das Land folgt aus dem belegten Sitz", () => {
  for (const [id, lands] of Object.entries({
    // Hannover, Braunschweig und Magdeburg
    nordlb: ["ni", "ni", "st"],
    helaba: ["he", "th"],
    "sparkasse-aurich-norden": ["ni", "ni"],
    // Der Stadtteil Harburg gehört zu Hamburg, auch wenn der SVN sie führt.
    "sparkasse-harburg-buxtehude": ["hh"],
    "weser-elbe-sparkasse": ["hb"],
    // Namensgleiche Orte: Münster in Westfalen, Mühlhausen in Thüringen.
    "lbs-nordwest": ["nw", "ni"],
    "sparkasse-unstrut-hainich": ["th"],
    // Ein Land liegt, wo es liegt.
    sn: ["sn"],
  }))
    assert.deepEqual(atlas.profile(id).lands, lands, id);
});

test("Ohne belegten Sitz bleibt das Land leer", () => {
  assert.equal(atlas.profile("sicherungssystem").seats, undefined);
  assert.deepEqual(atlas.profile("sicherungssystem").lands, []);
});

test("Zu jedem belegten Sitz im Inland ist das Land belegt", () => {
  // Newly documented foreign seats: DR Swiss GB 2025 PDF-S.6,
  // SV Konzern GB 2025 PDF-S.5 and SKP report 2025 PDF-S.7.
  const abroad = new Set([
    "Prag",
    "Luxemburg-Findel",
    "Zürich",
    "Linz",
    "Bertrange",
    "Luxemburg",
    "Singapur",
  ]);
  const foreignSeats = [
    ...(versichererLbs
      ? [
          ["oberoesterreichische-versicherung", "Linz"],
          ["sv-rueckversicherung", "Bertrange"],
        ]
      : []),
    ...(verbundunternehmen ? [["skp-re", "Luxemburg"]] : []),
    ["kfw-ipex-bank-asia", "Singapur"],
  ];
  for (const [id, seat] of foreignSeats) {
    assert.equal(atlas.profile(id).seats?.value, seat, id);
    assert.deepEqual(atlas.profile(id).lands, [], id);
  }
  const missing = atlas.graph.institutions.flatMap(({ id }) => {
    const seats = atlas.profile(id).seats?.value?.split(/, | und /) ?? [];
    const expected = seats.filter((seat) => !abroad.has(seat)).length;
    return seats.length && atlas.profile(id).lands.length !== expected
      ? [id]
      : [];
  });
  assert.deepEqual(missing, []);
});

test("Der historische Stand bleibt, wie er war: Nur Länder haben dort ein Land", () => {
  assert.deepEqual(reference.profile("nordlb").lands, []);
  assert.deepEqual(reference.profile("ni").lands, ["ni"]);
});

test("Ein Ort braucht einen Beleg und ein vorhandenes Land", () => {
  const id = "Bank A";
  const land = "Land";
  const seated = {
    ...example,
    institutions: example.institutions.map((i) =>
      i.id === id ? { ...i, seats: { value: "Musterstadt", evidence } } : i,
    ),
  };
  const load = (place: object) =>
    loadAtlas(composeSnapshot(seated, { places: [place] })).profile(id);
  assert.deepEqual(load({ id: "Musterstadt", land, evidence }).lands, [land]);
  assert.throws(
    () => load({ id: "Musterstadt", land, evidence: [] }),
    /Ort ohne Beleg: Musterstadt/,
  );
  assert.throws(
    () => load({ id: "Musterstadt", land: "fehlt", evidence }),
    /Unbekanntes Land: Musterstadt/,
  );
});
