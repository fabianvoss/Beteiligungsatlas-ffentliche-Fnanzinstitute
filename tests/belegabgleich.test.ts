import assert from "node:assert/strict";
import { test } from "node:test";
import {
  citedPage,
  columns,
  htmlText,
  isParaphrase,
  matcher,
} from "../scripts/evidence-match.ts";

const filler =
  "Der Bericht stellt die Lage der Sparkasse und die Entwicklung des Geschäftsjahres ausführlich dar. ";
const page = (text: string) => [filler + text];
const pdf = (...texts: string[]) => matcher(texts.map(page), true);

test("Umbrüche, Trennstriche, Leerraum und Anführungszeichen zählen nicht", () => {
  const match = pdf(
    "Träger der Spar-\nkasse ist der „Zweck-\nverband“  in\u00ad Aurich.",
  );
  assert.deepEqual(
    match('Träger der Sparkasse ist der "Zweckverband" in Aurich.', "PDF-S. 1"),
    { status: "bestätigt", pages: [1] },
  );
});

test("Steuerzeichen, Füllstriche und das Logo vor Finanzgruppe zählen nicht", () => {
  const match = pdf("Stadt Emden _______ 13,22\b% der -Finanzgruppe");
  assert.equal(
    match("Stadt Emden 13,22 % der S-Finanzgruppe", "PDF-S. 1").status,
    "bestätigt",
  );
});

test("eine andere Seite wird genannt, ein fremder Wortlaut nicht gefunden", () => {
  const match = pdf(
    "Erste Seite ohne den Satz.",
    "Das Land hält 25 % der Anteile.",
  );
  assert.deepEqual(match("Das Land hält 25 % der Anteile.", "PDF-S. 1"), {
    status: "andere Seite",
    pages: [2],
  });
  assert.equal(
    match("Die Stadt hält alles.", "PDF-S. 2").status,
    "nicht gefunden",
  );
  assert.equal(
    match("Das Land hält 25 % der Anteile.", "§ 2 Abs. 1").status,
    "bestätigt",
  );
});

test("„S.“ darf die aufgedruckte Seitenzahl meinen, „PDF-S.“ nicht", () => {
  const match = matcher(
    [["– 112 –\n\nDer Verband hat seinen Sitz in Uelzen.\n" + filler]],
    true,
  );
  const extract = "Der Verband hat seinen Sitz in Uelzen.";
  assert.equal(match(extract, "Amtsblatt S. 112").status, "bestätigt");
  assert.equal(match(extract, "PDF-S. 112").status, "andere Seite");
  assert.deepEqual(citedPage("S. 156 · Anteile · PDF-S. 158–159"), {
    kind: "pdf",
    from: 158,
    to: 159,
  });
  assert.equal(citedPage("§ 1 Abs. 2"), null);
});

test("Auslassungen verlangen die Reihenfolge, Tabellenzellen nicht", () => {
  const match = pdf("Anfang des Satzes und sein Ende. 3,04 T€ L-Bank");
  assert.equal(
    match("Anfang […] Ende", "PDF-S. 1").status,
    "bestätigt",
    "Auslassung",
  );
  assert.equal(match("Ende […] Anfang", "PDF-S. 1").status, "nicht gefunden");
  assert.equal(match("L-Bank · 3,04 T€", "PDF-S. 1").status, "bestätigt");
});

test("ein Auszug über den Seitenumbruch zählt auf beiden Seiten", () => {
  const match = pdf("Der Verband ist Träger", "der Sparkasse Norden.");
  const extract = "Der Verband ist Träger der Sparkasse Norden.";
  // Der Fülltext der zweiten Seite stört den Zusammenhang, daher ohne ihn.
  const bare = matcher(
    [[filler + "Der Verband ist Träger"], ["der Sparkasse Norden." + filler]],
    true,
  );
  assert.equal(match(extract, "PDF-S. 1").status, "nicht gefunden");
  assert.equal(bare(extract, "PDF-S. 1").status, "bestätigt");
  assert.equal(bare(extract, "PDF-S. 2").status, "bestätigt");
});

test("Spaltensatz wird spaltenweise gelesen", () => {
  const layout = [
    "Vorstand          Träger            Bilanzsumme",
    "Kreissparkasse    Landkreis Harz    3.349",
  ].join("\n");
  const match = matcher([[filler + layout, filler + columns(layout)]], true);
  assert.equal(match("Träger Landkreis Harz", "PDF-S. 1").status, "bestätigt");
});

test("doppelt gezeichnete Buchstaben: gefunden oder nicht lesbar", () => {
  const match = matcher(
    [["Diie Sparkkassse mmitt ddemm Sitzz inn Zeevenn hheißtt sso."]],
    true,
  );
  assert.equal(match("mit dem Sitz in Zeven", "PDF-S. 1").status, "bestätigt");
});

test("Bildseiten und Schriften ohne Zeichentabelle sind nicht lesbar", () => {
  const match = matcher(
    [["D. Übersicht"], ["6SDU\u0003NDV\u0003VH\u0003 ".repeat(20)]],
    true,
  );
  for (const location of ["PDF-S. 1", "PDF-S. 2"])
    assert.equal(
      match("Land Niedersachsen 100 %", location).status,
      "nicht lesbar",
    );
});

test("ein Lesefehler bleibt „nicht gefunden“ und zeigt die ähnliche Stelle", () => {
  const result = pdf("Träger (SS5, 30 NSpG) ist die Stadt Emden.")(
    "Träger (§§ 5, 30 NSpG) ist die Stadt Emden.",
    "PDF-S. 1",
  );
  assert.equal(result.status, "nicht gefunden");
  assert.match(result.note!, /fast wörtlich auf S\. 1.*ss5,30/);
});

test("HTML ohne Skripte, mit Umlauten und Bildbeschriftungen", () => {
  const text = htmlText(
    '<script>var x = "geheim"</script><p>Th&uuml;rin<b>gen</b> und L&#228;nder</p><img alt="Verband Kiel">',
  );
  assert.doesNotMatch(text, /geheim/);
  const match = matcher([[text]], false);
  assert.equal(match("Thüringen und Länder", "Präambel").status, "bestätigt");
  assert.equal(match("Verband Kiel", "Logos").status, "bestätigt");
  assert.match(match("Albersdorf", "PDF-S. 64").note!, /liefert HTML/);
});

test("gekennzeichnete Wiedergaben sind kein wörtlicher Auszug", () => {
  assert.ok(isParaphrase("A → 100 % → B (Transkription)"));
  assert.ok(!isParaphrase("Der Anteil (25 %) liegt beim Land."));
});
