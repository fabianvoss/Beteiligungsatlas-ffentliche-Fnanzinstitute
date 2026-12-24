// Gehört zum Wegwerfcode in src/entwurf/ (#94) und wird mit ihm gelöscht.
import assert from "node:assert/strict";
import test from "node:test";
import { atlas } from "../src/model.ts";
import {
  bestand,
  einflussAn,
  einflussEigentuemer,
  vermoegenEigentuemer,
  type Netz,
  type Posten,
} from "../src/entwurf/rechnung.ts";

const werte = (list: Posten[]) =>
  Object.fromEntries(list.map((p) => [p.id, p.bp]));
const summe = (list: Posten[]) => list.reduce((s, p) => s + (p.bp ?? 0), 0);

test("Oldenburg: Einfluss 90/10, Vermögen 72/19/9", () => {
  const ziel = "oeffentliche-leben-oldenburg";
  assert.deepEqual(werte(einflussEigentuemer(bestand, ziel)), {
    "landschaftliche-brandkasse-hannover": 9000,
    ni: 1000,
  });
  assert.deepEqual(werte(vermoegenEigentuemer(ziel)), {
    "landschaftliche-brandkasse-hannover": 7200,
    ni: 1900,
    svn: 900,
  });
});

test("Niedersachsen hat in beiden Ansichten 58,11 % an der NORD/LB", () => {
  const einfluss = einflussEigentuemer(bestand, "nordlb");
  const vermoegen = vermoegenEigentuemer("nordlb");
  assert.equal(werte(einfluss).ni, 5811);
  assert.equal(werte(vermoegen).ni, 5811);
  assert.equal(summe(einfluss), 10000);
  assert.equal(summe(vermoegen), 10000);
});

test("Treuhand zählt beim Treugeber, bei mehreren nach Einfluss beim Treuhänder", () => {
  const einfluss = werte(einflussEigentuemer(bestand, "nordlb"));
  assert.equal(einfluss.sicherungsreserve, 1189);
  assert.equal(einfluss.gamma, 1189);
  const vermoegen = werte(vermoegenEigentuemer("nordlb"));
  assert.equal(vermoegen.sicherungsreserve, 1189);
  assert.equal(vermoegen.sparkassenstuetzungsfonds, 1189);
});

test("Ostfriesische Brandkasse: genau 50 % sind keine Mehrheit", () => {
  const ziel = "ostfriesische-brandkasse";
  const erwartet = {
    "ostfriesische-landschaft": 5000,
    "landschaftliche-brandkasse-hannover": 2500,
    svn: 2500,
  };
  assert.deepEqual(werte(einflussEigentuemer(bestand, ziel)), erwartet);
  assert.deepEqual(werte(vermoegenEigentuemer(ziel)), erwartet);
});

test("SaarLB: ohne belegte Quoten bleibt alles offen", () => {
  for (const list of [
    einflussEigentuemer(bestand, "saarlb"),
    vermoegenEigentuemer("saarlb"),
  ])
    assert.ok(list.length && list.every((p) => p.bp === null));
});

test("Jeder unmittelbare Anteil zählt nach Einfluss genau einmal", () => {
  for (const { id } of atlas.graph.institutions) {
    const direkt = bestand(id).reduce((s, h) => s + (h.bp ?? 0), 0);
    assert.equal(summe(einflussEigentuemer(bestand, id)), direkt, id);
  }
});

test("Auch bei gegenseitiger Beteiligung zählt jeder Anteil einmal", () => {
  const netz: Netz = (id) =>
    ({
      a: [
        { source: "b", bp: 6000 },
        { source: "x", bp: 4000 },
      ],
      b: [
        { source: "a", bp: 6000 },
        { source: "y", bp: 4000 },
      ],
      ziel: [
        { source: "a", bp: 3000 },
        { source: "b", bp: 7000 },
      ],
    })[id] ?? [];
  const list = einflussEigentuemer(netz, "ziel", new Map());
  assert.equal(summe(list), 10000);
});

test("Eine Mehrheit zählt voll, zusammen mit den eigenen Anteilen", () => {
  assert.equal(einflussAn(bestand, "ni", "nordlb"), 5811);
});

test("Fehlt ein Teil der Kette, bleibt der belegte Anteil als Mindestwert", () => {
  const land = vermoegenEigentuemer("lbbw").find((p) => p.id === "bw");
  assert.deepEqual([land?.bp, land?.mindestens], [2688, true]);
});
