// A deterministic Latin shaping estimate for the close-up domain tests. The
// rounded integer advances in plex-widths.ts are useful for synthetic tests,
// but cannot represent the fractional advances of the variable font. See the
// generator for the pinned font, RAQM versions and source of kerning pairs.
// Real Canvas (including platform fallback, contextual shaping and painting)
// remains the independent browser oracle, not this test-only adapter.
import data from "./plex-shaping-data.json" with { type: "json" };
import { figureFont, nameFont } from "../src/lettering.ts";
export const shapingSource = data.plexSha;

const fallback = new Map(Object.entries(data.fallback.widths));
const fonts = new Map<
  string,
  { size: number; advances: Map<string, number>; pairs: Map<string, number> }
>(
  data.fonts.map((font) => {
    const pairs = new Map<string, number>();
    for (const group of font.groups) {
      const [left, rows] = group as [string[], [number, string[]][]];
      for (const a of left)
        for (const [delta, right] of rows)
          for (const b of right) pairs.set(a + "\0" + b, delta);
    }
    const name = font.weight === 500;
    return [
      name ? nameFont : figureFont,
      {
        size: name ? 12 : 11,
        advances: new Map(Object.entries(font.adv)),
        pairs,
      },
    ] as const;
  }),
);

export function shapingWidth(text: string, font: string) {
  const { size, advances, pairs } = fonts.get(font)!;
  // The actual Latin font's default liga substitution is fi. NFC handles
  // canonically equivalent precomposed characters. Every advance is in 1/64 of
  // a font unit (1000 units per em), including the fractional pair adjustments.
  const glyphs = text.normalize("NFC").match(/fi|[\s\S]/gu) ?? [];
  let units = 0;
  glyphs.forEach((glyph, i) => {
    const width = advances.get(glyph);
    if (width === undefined) {
      const alternate = fallback.get(glyph);
      if (alternate === undefined) throw new Error(`Unknown glyph: ${glyph}`);
      // Arial on our Linux runner resolves to Liberation Sans Regular. This is
      // an independent estimate of the fallback, not an assertion about every
      // OS/browser. Missing glyphs in this stock are isolated within words.
      units += (alternate * 64000) / data.fallback.units;
    } else units += width;
    if (i) units += pairs.get(glyphs[i - 1] + "\0" + glyph) ?? 0;
  });
  return (units * size) / 64000;
}
