// A line between two institutions, as the map gets it: what it says and how it
// runs beside others. It knows nothing of the data, so that whoever only draws
// or touches lines doesn't load them.
import type { RelationshipKind } from "./atlas.ts";
import type { Row } from "./frame.ts";
import type { TotalLine } from "./net-of.ts";
import type { Measure } from "./open-sky.ts";

/** A line between two institutions, with all it says and opens. */
export type Line = {
  id: string;
  source: string;
  target: string;
  kind: RelationshipKind;
  style: TotalLine["style"];
  /** The figure, and what stands before and after it. */
  value?: string;
  before?: string;
  after?: string;
  /** Who, whom, how and how much. */
  name: string;
  /** The recorded relationship behind the line, if there is one. */
  recorded?: string;
  /** This line opens a way, even if it represents a single recorded relationship. */
  opensWay?: boolean;
  /** How high the share is, to put the highest first. */
  share: number | null;
};

export const touches = ({ source, target }: Line, id: string) =>
  source === id || target === id;
/** The other end of the actual relationship opened from a selection. */
export function wayDestination(
  { source, target }: Pick<Line, "source" | "target">,
  focus: string | undefined,
): string | undefined {
  if (source === target) return;
  if (focus === source) return target;
  if (focus === target) return source;
}
/** What lines say, to notice whether anything changed. */
export const wording = (lines: readonly Line[] = []) =>
  lines.map((l) => l.id + l.name).join();

/** The figure of a line, in as many rows as it takes. */
export const rowsOf = (line: Line): Row[] => [
  { text: [line.before, line.value].filter(Boolean).join(" "), line },
  ...(line.after ? [{ text: line.after, line }] : []),
];
/** The figure of a line in one row. */
export const figureText = (line: Line) =>
  rowsOf(line)
    .map((row) => row.text)
    .join(" ");
/** How much of its line that takes. */
export const figureWidth = (line: Line, measure: Measure) =>
  measure.row({ text: figureText(line) }) + 6;

/**
 * Lines between the same two run side by side. Those of the selection share the
 * room among themselves, whatever is recorded beside them.
 */
export function lanesOf(...groups: (readonly Line[] | undefined)[]) {
  const lanes = new Map<Line, number>();
  for (const lines of groups) {
    const pairs = new Map<string, Line[]>();
    for (const line of lines ?? []) {
      const pair = [line.source, line.target].sort().join(" ");
      const list = pairs.get(pair);
      if (list) list.push(line);
      else pairs.set(pair, [line]);
    }
    for (const list of pairs.values())
      if (list.length > 1)
        list.forEach((line, i) => {
          const lane = (i - (list.length - 1) / 2) * 7;
          lanes.set(line, line.source < line.target ? lane : -lane);
        });
  }
  return lanes;
}
