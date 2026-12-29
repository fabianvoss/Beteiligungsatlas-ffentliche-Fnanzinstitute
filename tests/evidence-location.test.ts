import assert from "node:assert/strict";
import { test } from "node:test";
import { evidenceHref } from "../src/evidence-location.ts";

const pdf = "https://example.org/bericht.pdf";

test("Eine gedruckte Seitenzahl im Amtsblatt verlinkt nur die Datei", () => {
  assert.equal(evidenceHref(pdf, "Satzung § 4 Abs. 2 · S. 699"), pdf);
});

test("Eine ausdrücklich genannte PDF-Seite ist das Sprungziel", () => {
  assert.equal(
    evidenceHref(pdf, "PDF-Seite 49 · Sparkassen"),
    pdf + "#page=49",
  );
});

test("PDF-Seitenangabe hat Vorrang vor aufgedruckter Seitenzahl und voreingestellter PDF-Seite", () => {
  assert.equal(
    evidenceHref(pdf + "?download=1#page=186", "S. 189 · PDF-S. 192–193"),
    pdf + "?download=1#page=192",
  );
});
test("Vorhandene Quellenlinks mitsamt Anker bleiben ohne ausdrückliche PDF-Seitenangabe unverändert", () => {
  assert.equal(evidenceHref(pdf + "#page=3", "§ 2 Abs. 1"), pdf + "#page=3");
  assert.equal(evidenceHref(pdf + "#page=80", "S. 80"), pdf + "#page=80");
  const html = "https://example.org/gesetz#par4";
  assert.equal(evidenceHref(html, "§ 4 · S. 18"), html);
});
