import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import universe from "../data/universe/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };

test("Der Abgleich weist erfasste und fehlende Sparkassen der Grundgesamtheit aus", () => {
  const result = loadSparkassenUniverse(atlas, universe);
  // 36 Ranglistenzeilen mit SVN und die Weser-Elbe Sparkasse
  assert.equal(result.expected, 37);
  assert.equal(result.found + result.missing.length, 37);
  assert.equal(result.found, 37);
  assert.deepEqual(result.missing, []);
});

type Input = typeof universe;
const rejects = (change: (input: Input) => void, message: RegExp) => {
  const input = structuredClone(universe);
  change(input);
  assert.throws(() => loadSparkassenUniverse(atlas, input), message);
};
const entry = (input: Input, name: string) => {
  const found = input.entries.find((e) => e.name === name);
  assert.ok(found, name);
  return found as Omit<Input["entries"][number], "id"> & { id?: string };
};

test("Doppelte Identitäten in der Grundgesamtheit werden abgewiesen", () => {
  rejects((u) => {
    u.entries.push(
      structuredClone(
        u.entries.find((e) => e.name === "Stadtsparkasse Burgdorf")!,
      ),
    );
  }, /Doppelt/);
  rejects((u) => {
    entry(u, "Stadtsparkasse Burgdorf").rank = 169;
  }, /Doppelt/);
  rejects((u) => {
    Object.assign(entry(u, "Stadtsparkasse Burgdorf"), {
      status: "erfasst",
      id: "sparkasse-aurich-norden",
    });
  }, /Doppelt/);
});

test("Abdeckung und Netz müssen zur Grundgesamtheit passen", () => {
  // Als erfasst gemeldet, aber nicht belegt im Netz
  rejects((u) => {
    Object.assign(entry(u, "Stadtsparkasse Burgdorf"), {
      status: "erfasst",
      id: "sparkasse-burgdorf",
    });
  }, /Burgdorf/);
  rejects((u) => {
    delete entry(u, "Sparkasse Aurich-Norden in Ostfriesland").id;
  }, /Aurich-Norden/);
  // Kennung einer anderen Institution
  rejects((u) => {
    entry(u, "Sparkasse Aurich-Norden in Ostfriesland").id =
      "zv-sparkasse-aurich-norden";
  }, /Aurich-Norden/);
  // Im Netz vorhanden, aber als fehlend geführt
  rejects((u) => {
    const aurich = entry(u, "Sparkasse Aurich-Norden in Ostfriesland");
    aurich.status = "fehlt";
    delete aurich.id;
  }, /Aurich-Norden/);
  // Im Netz vorhanden, aber nicht Teil der Grundgesamtheit
  rejects((u) => {
    u.entries = u.entries.filter((e) => e.rank !== 169);
  }, /sparkasse-aurich-norden/);
});

test("Stichtag, Prüfzeitpunkt, Quellen und ausgewiesene Zahlen werden geprüft", () => {
  rejects((u) => {
    u.asOf = "2024-12-31";
  }, /Stichtag/);
  rejects((u) => {
    u.sources.push("unbekannt");
  }, /Quelle/);
  rejects((u) => {
    u.deviations[0].source = "unbekannt";
  }, /Quelle/);
  // Die Abdeckungszeile nennt eine andere Zahl als der Abgleich
  rejects((u) => {
    u.entries.push({ rank: 999, name: "Nicht erfasste Sparkasse" } as never);
    Object.assign(entry(u, "Nicht erfasste Sparkasse"), {
      seat: "Hannover",
      status: "fehlt",
    });
  }, /Abdeckung/);
});
