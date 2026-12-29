import { test } from "node:test";
import assert from "node:assert/strict";
import { figureFont, nameFont } from "../src/lettering.ts";
import { shapingWidth } from "./plex-shaping.ts";
import { plexWidth } from "./plex-widths.ts";

test("Die metrischen Werte behalten Ligatur, Kerning und Bruchteile bei", () => {
  for (const font of [nameFont, figureFont]) {
    assert.ok(
      shapingWidth("AV", font) <
        shapingWidth("A", font) + shapingWidth("V", font),
    );
    assert.ok(
      shapingWidth("fi", font) <
        shapingWidth("f", font) + shapingWidth("i", font),
    );
    assert.notEqual(shapingWidth("Vater", font), plexWidth("Vater", font));
  }
  assert.equal(shapingWidth("Land Niedersachsen", nameFont), 111.5536875);
});

test("Kanonisch gleiche Zeichen und belegte Ersatzschrift werden gemessen", () => {
  assert.equal(shapingWidth("a\u0308", nameFont), shapingWidth("ä", nameFont));
  assert.equal(shapingWidth("ť", nameFont), 4.5);
  assert.ok(shapingWidth("š", nameFont) < 12);
  assert.throws(() => shapingWidth("🦊", nameFont), /Unknown glyph/);
});
