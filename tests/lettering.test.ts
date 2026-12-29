// Schriftbreiten, wenn die Schrift erst nach der Karte ankommt, ohne Browser:
// Dessen Zeichenfläche ist hier eine Attrappe, bei der jeder Buchstabe gleich
// breit ist.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { figureFont, Lettering, nameFont } from "../src/lettering.ts";
import { Skies } from "../src/open-sky.ts";
import { Picture } from "../src/picture.ts";
import { graph } from "./graphs.ts";
import { hyphenated } from "../src/model.ts";
import { plexWidth } from "./plex-widths.ts";

/** How wide a letter is by now in each font. */
const letter: Record<string, number> = {};
const missing = { [nameFont]: 7, [figureFont]: 6 };
const noop = () => {};
const canvas = () =>
  new Proxy({} as Record<string, unknown>, {
    get: (own, key: string) =>
      key === "measureText"
        ? (text: string) => ({
            width: text.length * letter[own.font as string],
          })
        : key.startsWith("create")
          ? () => ({ addColorStop: noop })
          : (own[key] ?? noop),
  }) as unknown as CanvasRenderingContext2D;
const surface = () => ({ getContext: canvas }) as unknown as HTMLCanvasElement;
Object.assign(globalThis, { document: { createElement: surface } });

const lettering = () => {
  Object.assign(letter, missing);
  return new Lettering((id) => id);
};

test("Neu gemessen wird nur, wenn sich eine Breite geändert hat", () => {
  const text = lettering();
  const before = text.block("Sparkasse", [{ text: "50 %" }]);
  assert.equal(text.remeasure(), false);
  letter[nameFont] = 8;
  assert.equal(text.remeasure(), true);
  assert.equal(before.width, 9 * 7 + 4);
  assert.equal(text.block("Sparkasse").width, 9 * 8 + 4);
  assert.equal(text.remeasure(), false);
});

test("Ein Name bricht nach neuen Breiten auch anders um", () => {
  const text = lettering();
  assert.equal(text.block("Bank Hannover").lines.length, 1);
  letter[nameFont] = 8;
  assert.ok(text.remeasure());
  assert.deepEqual(text.block("Bank Hannover").lines, ["Bank", "Hannover"]);
});

test("Eine Schrift, mit der noch nichts gemessen ist, hinterlässt nichts Altes", () => {
  const text = lettering();
  text.block("Sparkasse");
  letter[figureFont] = 9;
  // Nobody was told a width that is wrong by now.
  assert.equal(text.remeasure(), false);
  assert.equal(text.row({ text: "50 %" }), 4 * 9);
  letter[figureFont] = 5;
  assert.equal(text.remeasure(), true);
  assert.equal(text.row({ text: "50 %" }), 4 * 5);
});

/** A map whose page answers for its fonts, and how often it works out the sky. */
function mapOf(t: TestContext) {
  Object.assign(letter, missing);
  let next: FrameRequestCallback | undefined;
  const fonts = Object.assign(new EventTarget(), {
    check: () => false,
    load: () => Promise.resolve([]),
  });
  Object.assign(document, { fonts });
  Object.assign(globalThis, {
    window: globalThis,
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: (then: FrameRequestCallback) => {
      next = then;
      return 1;
    },
    cancelAnimationFrame: noop,
  });
  const skies = t.mock.method(Skies.prototype, "for");
  const net = graph(
    ["Hannover", "Göttingen", "Celle", "Peine", "Stade"],
    ["Göttingen", "Celle", "Peine", "Stade"].map((id) => [id, "Hannover"]),
  );
  const picture = new Picture(surface(), surface(), net, {
    moving: noop,
    rest: noop,
    focused: noop,
  });
  t.after(() => picture.destroy());
  return {
    picture,
    arrive: () => fonts.dispatchEvent(new Event("loadingdone")),
    /** Draws what is waiting, and tells the width of a name in it. */
    drawn() {
      const draw = next;
      next = undefined;
      draw?.(performance.now());
      const { left, right } = picture.look("Hannover")!.name!;
      return right - left;
    },
    skies: () => new Set(skies.mock.calls.map(({ result }) => result)).size,
  };
}

test("Der Himmel wird erst neu berechnet, wenn die Schrift andere Breiten hat", async (t) => {
  const { picture, arrive, drawn, skies } = mapOf(t);
  picture.resize(1264, 640, 1);
  assert.equal(drawn(), 8 * 7 + 4);
  // The page tells several times that a font is there.
  await Promise.resolve();
  arrive();
  assert.equal(drawn(), 8 * 7 + 4);
  assert.equal(skies(), 1);
  letter[nameFont] = 8;
  arrive();
  arrive();
  assert.equal(drawn(), 8 * 8 + 4);
  assert.equal(skies(), 2);
});

test("Kommt die Schrift vor dem ersten Bild, gelten gleich ihre Breiten", (t) => {
  const { picture, arrive, drawn, skies } = mapOf(t);
  letter[nameFont] = 8;
  arrive();
  picture.resize(1264, 640, 1);
  assert.equal(drawn(), 8 * 8 + 4);
  assert.equal(skies(), 1);
});

// The longest actual institution names from the full-stock data draft. The
// name body must not discard words to fit a narrow screen.
test("Zweckverbandsnamen brechen nur an zulässigen Wortfugen", () => {
  const text = new Lettering(hyphenated, plexWidth);
  const name = "Sparkassenzweckverband";
  assert.ok(text.block(name).width <= 96);
  assert.equal(text.block(name).lines.join("").replace(/-/g, ""), name);
  assert.deepEqual(text.block("Zweckverband", [], 50).lines, [
    "Zweck-",
    "verband",
  ]);
});

test("Ein langer belegter Name erhält weitere Zeilen statt Überbreite", () => {
  const text = new Lettering(hyphenated, plexWidth);
  const name =
    "Zweckverband Sparkasse Kulmbach-Kronach-Ludwigsstadt mit Märkten Thurnau, Wirsberg und Marktschorgast";
  const body = text.block(name);
  assert.deepEqual(body.lines, [
    "Zweckverband",
    "Sparkasse",
    "Kulmbach-",
    "Kronach-",
    "Ludwigsstadt",
    "mit Märkten",
    "Thurnau,",
    "Wirsberg und",
    "Marktschorgast",
  ]);
  assert.ok(body.lines.length > 3);
  assert.ok(body.width <= 96, `${body.width}`);
  assert.equal(
    body.lines.join(" ").replace(/[- ]/g, ""),
    name.replace(/[- ]/g, ""),
  );
});

test("Weitere belegte Namen des großen Bestands passen vollständig in schmale Zeilen", () => {
  const text = new Lettering(hyphenated, plexWidth);
  for (const name of [
    "Sparkassenzweckverband Vereinigte Sparkassen Forchheim-Gräfenberg-Ebermannstadt",
    "Zweckverband der Vereinigten Sparkassen im Landkreis Neustadt a.d. Aisch-Bad Windsheim",
    "Zweckverband Vereinigte Sparkassen Eschenbach i.d.OPf. Neustadt a.d.Waldnaab Vohenstrauß",
  ]) {
    const body = text.block(name);
    assert.ok(body.width <= 96, `${name}: ${body.width}`);
    assert.equal(
      body.lines.join("").replace(/[- ]/g, ""),
      name.replace(/[- ]/g, ""),
    );
  }
});
