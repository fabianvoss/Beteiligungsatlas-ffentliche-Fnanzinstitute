// How wide names are and where they break.
import type { Label } from "./frame.ts";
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

export class Lettering {
  private widths = new Map<string, number>();
  private broken = new Map<string, string[]>();

  /** Measures anew, once the font is there. */
  forget() {
    this.widths.clear();
    this.broken.clear();
  }

  measure(text: string, font = nameFont) {
    const key = font + text;
    let width = this.widths.get(key);
    if (width === undefined) {
      width = textWidth(text, font);
      this.widths.set(key, width);
    }
    return width;
  }

  /**
   * A long name in as few lines as fit into the width, at most three, broken
   * behind spaces, hyphens and soft hyphens. No word is ever cut elsewhere.
   */
  wrap(name: string, max: number): string[] {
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
    return best;
  }
}
