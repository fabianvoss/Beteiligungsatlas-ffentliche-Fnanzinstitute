import type { Graph } from "../src/atlas.ts";
import type { Measure } from "../src/open-sky.ts";

/** About what a text takes up, in letters that wide. */
export function letters(net: {
  institutions: readonly Pick<Graph["institutions"][number], "id" | "short">[];
}) {
  const names = new Map(net.institutions.map((n) => [n.id, n.short]));
  const font = { letter: 6.5 };
  const measure: Measure = {
    block(id, rows = [], wrap = 92) {
      const lines = [""];
      for (const part of names.get(id)!.split(/(?<=[ -])/)) {
        const longer = lines.at(-1) + part;
        if (lines.length < 3 && longer.length * font.letter > wrap)
          lines.push(part);
        else lines[lines.length - 1] = longer;
      }
      const texts = [...lines, ...rows.map(({ text }) => text)];
      return {
        lines,
        rows,
        width: Math.max(...texts.map((t) => t.length)) * font.letter + 4,
        height: 14 * lines.length + 13 * rows.length,
      };
    },
    row: ({ text }) => text.length * font.letter,
  };
  return { font, measure };
}
