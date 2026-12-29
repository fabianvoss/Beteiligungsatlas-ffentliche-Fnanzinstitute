// How wide names are and where they break.
import type { Label, Row } from "./frame.ts";
import type { Block, Measure } from "./open-sky.ts";
import type { Rect } from "./point.ts";

/** Only made to measure, so that the rest works without a browser. */
let context: CanvasRenderingContext2D | undefined;
export function textWidth(text: string, font: string) {
  context ??= document.createElement("canvas").getContext("2d")!;
  context.font = font;
  return context.measureText(text).width;
}

export const nameFont = "500 12px Plex, Arial, sans-serif";
export const figureFont = "400 11px Plex, Arial, sans-serif";
/** The height of a line of a name and of a figure. */
export const lineHeight = { name: 14, figure: 13 };
/** Where the small text under a name stands. */
export const rowBox = (label: Label, i: number): Rect => {
  const top =
    label.top + label.lines.length * lineHeight.name + i * lineHeight.figure;
  return { ...label, top, bottom: top + lineHeight.figure };
};

/** How wide a name may get in pixels before it breaks. */
export const nameWidth = 92;

/** Measures texts in the font of the map, as the browser draws them. */
export class Lettering implements Measure {
  /** The name of an institution, with soft hyphens. */
  private name: (id: string) => string;
  private readonly width: (text: string, font: string) => number;
  readonly compactBlock?: (
    id: string,
    rows?: readonly Row[],
    wrap?: number,
  ) => Block | undefined;
  /** Every width that was ever told, by font and text. */
  private widths = {
    [nameFont]: new Map<string, number>(),
    [figureFont]: new Map<string, number>(),
  };
  private broken = new Map<string, string[]>();

  constructor(
    name: (id: string) => string,
    width: (text: string, font: string) => number = textWidth,
    compact?: (id: string) => string | undefined,
  ) {
    this.name = name;
    this.width = width;
    if (compact)
      this.compactBlock = (id, rows = [], wrap = nameWidth) => {
        const name = compact(id);
        if (name) return this.blockOf(name, rows, wrap);
      };
  }

  /**
   * Measures anew what it has told, as a font may have arrived. Only if this is
   * true, some of it was wrong, and whatever was worked out from it is, too. What
   * was never measured with that font can't be wrong.
   */
  remeasure() {
    let changed = false;
    for (const [font, widths] of Object.entries(this.widths))
      for (const [text, before] of widths) {
        const width = this.width(text, font);
        if (width === before) continue;
        widths.set(text, width);
        changed = true;
      }
    if (changed) this.broken.clear();
    return changed;
  }

  block(id: string, rows: readonly Row[] = [], wrap = nameWidth): Block {
    return this.blockOf(this.name(id), rows, wrap);
  }
  private blockOf(name: string, rows: readonly Row[], wrap: number): Block {
    const lines = this.wrap(name, wrap);
    const widths = [
      ...lines.map((line) => this.measure(line)),
      ...rows.map((row) => this.row(row)),
    ];
    return {
      lines,
      rows,
      width: Math.max(...widths) + 4,
      height: lines.length * lineHeight.name + rows.length * lineHeight.figure,
    };
  }
  row({ text }: Row) {
    return this.measure(text, figureFont);
  }

  private measure(
    text: string,
    font: typeof nameFont | typeof figureFont = nameFont,
  ) {
    const widths = this.widths[font];
    let width = widths.get(text);
    if (width === undefined) {
      width = this.width(text, font);
      widths.set(text, width);
    }
    return width;
  }

  /**
   * A long name in as few lines as fit into the width, broken behind spaces,
   * hyphens and soft hyphens. Prefer the familiar balanced one to three lines;
   * use further lines when necessary rather than let a long name overflow.
   * No word is ever cut elsewhere.
   */
  private wrap(name: string, max: number): string[] {
    const key = max + name;
    let lines = this.broken.get(key);
    if (!lines) {
      lines = this.breakUp(name, max);
      this.broken.set(key, lines);
    }
    return lines;
  }

  private breakUp(name: string, max: number) {
    const parts = name.split(/(?<=[ \u00ad-])/);
    const text = (from: number, to: number) => {
      const joined = parts.slice(from, to).join("").trimEnd();
      return (
        joined.replaceAll("\u00ad", "") + (joined.endsWith("\u00ad") ? "-" : "")
      );
    };
    const wide = (lines: string[]) =>
      Math.max(...lines.map((line) => this.measure(line)));
    let best = [text(0, parts.length)];
    if (wide(best) <= max) return best;
    const { length } = parts;
    const consider = (lines: string[]) => {
      if (wide(lines) < wide(best) - 0.5) best = lines;
    };
    for (let i = 1; i < length; i++) consider([text(0, i), text(i, length)]);
    if (wide(best) <= max) return best;
    for (let i = 1; i < length - 1; i++)
      for (let j = i + 1; j < length; j++)
        consider([text(0, i), text(i, j), text(j, length)]);
    // Keep the balanced layout unless further lines can actually reduce its
    // width. An indivisible word may itself be wider than the desired width.
    const needed = Math.max(
      max,
      ...parts.map((_, i) => this.measure(text(i, i + 1))),
    );
    if (wide(best) <= needed) return best;
    const wrapped: string[] = [];
    let from = 0;
    for (let to = 1; to <= length; to++) {
      if (this.measure(text(from, to)) <= needed || to === from + 1) continue;
      wrapped.push(text(from, to - 1));
      from = to - 1;
    }
    wrapped.push(text(from, length));
    return wrapped;
  }
}
