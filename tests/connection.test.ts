import assert from "node:assert/strict";
import { test } from "node:test";
import { connection, relationshipSentence } from "../src/connection.ts";
import { relationshipKinds } from "../src/atlas.ts";
import { atlas } from "../src/model.ts";

test("Verbindungssätze nennen für jede Art die belegte Richtung", () => {
  const sentences = [
    "Quelle ist Träger von Ziel.",
    "Quelle ist Mitglied bei Ziel.",
    "Quelle übernimmt die Zentralbankfunktion für Ziel.",
    "Ziel gehört organisatorisch zu Quelle.",
    "Ziel handelt treuhänderisch für Quelle.",
    "Quelle hat die Komplementärstellung bei Ziel.",
    "Quelle hält 25,00 % am Kapital von Ziel.",
  ];
  for (const [index, kind] of relationshipKinds.entries()) {
    assert.equal(
      relationshipSentence("Quelle", "Ziel", {
        kinds: [kind],
        bp: 2500,
        associationBp: null,
        soleHolder: false,
      }),
      sentences[index],
    );
  }
});

test("Verbindungssätze zeigen alleinige Trägerschaft und offene Kapitalquote gemeinsam", () => {
  assert.equal(
    relationshipSentence("A", "B", {
      kinds: ["Trägerschaft", "Kapitalbeteiligung"],
      bp: null,
      associationBp: null,
      soleHolder: true,
    }),
    "A ist alleiniger Träger von B und A ist mit offenem Anteil am Kapital von B beteiligt.",
  );
});

test("Die direkte KfW-Quote nennt den Anteilsnachweis vor der Trägerschaft", () => {
  const view = connection(atlas, { kind: "relationship", id: "bund-kfw" });
  assert.equal(view.bp, 8000);
  assert.equal(view.amount, "3.000.000.000,00 €");
  assert.equal(view.primary?.items[0]?.source, "foerder-kfw-he-2025");
  assert.ok(
    view.groups.some(({ items }) =>
      items.some(({ source }) => source === "foerder-kfw-gesetz-2020"),
    ),
  );
});
