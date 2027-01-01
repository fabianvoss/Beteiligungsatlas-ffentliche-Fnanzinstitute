// Holds what one state of the map did in a step against what another one did.

/** Lines and arcs of a path: which commands, and all their numbers in a row. */
export type Path = { ops: string; at: number[] };
/** The commands of a path: a letter for each, and how many numbers it takes. */
export const segments: Record<string, [letter: string, numbers: number]> = {
  moveTo: ["M", 2],
  lineTo: ["L", 2],
  arc: ["A", 6],
  rect: ["B", 4],
  roundRect: ["R", 5],
  closePath: ["Z", 0],
};
const numbers = Object.fromEntries(Object.values(segments));
/** One command, institution, line or tap, with all that counts about it. */
export type Item = Record<string, unknown>;
export type Entry = {
  kind: "Bild" | "Szene" | "Unterwegs" | "Auswahl" | "Zurück" | "Treffer";
  items: Item[];
};
export type Difference = {
  /** Which of its kind, such as "Bild 3". */
  entry: string;
  /** The first three items that differ. */
  first: string[];
};

/** Whether two values differ by no more than computing leaves behind. */
function same(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number")
    return Math.abs(a - b) < 0.001;
  if (!a || !b || typeof a !== "object" || typeof b !== "object")
    return a === b;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((value, i) => same(value, b[i]));
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => key in b && same(a[key as never], b[key as never]))
  );
}

const tell = (value: unknown): string =>
  typeof value === "number"
    ? String(Number(value.toFixed(3)))
    : value === undefined
      ? "nichts"
      : typeof value === "object"
        ? JSON.stringify(value, (_, v) =>
            typeof v === "number" ? Number(v.toFixed(3)) : v,
          ).slice(0, 160)
        : String(value);

/** The points of a path, each with the command that leads there. */
function pointsOf({ ops, at }: Path) {
  let next = 0;
  return [...ops].map((op) => at.slice(next, (next += numbers[op])));
}
const point = (at?: number[]) =>
  at ? `(${at.map(tell).join(", ")})` : "nichts";

/** A path stands where it begins. */
const placed = (item: Item): Item => {
  const [x, y] = (item.path as Path | undefined)?.at ?? [];
  return x === undefined ? item : { ...item, x, y };
};

/** What differs between two items, and where on the map that is. */
function changes(a: Item, b: Item): { text: string; at: Item } {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (key) => !same(a[key], b[key]),
  );
  let at = placed(a);
  const text = keys.map((key) => {
    if (key !== "path" || !a.path || !b.path)
      return `${key} ${tell(a[key])} → ${tell(b[key])}`;
    const [was, is] = [a.path as Path, b.path as Path].map(pointsOf);
    const i = [...Array(Math.max(was.length, is.length)).keys()].find(
      (i) => !same(was[i], is[i]),
    );
    // Another kind of line to the same points.
    if (i === undefined) return "path andere Befehle";
    const [x, y] = was[i] ?? is[i];
    at = { ...a, x, y };
    return `Punkt ${i + 1} ${point(was[i])} → ${point(is[i])}`;
  });
  return { text: text.join(", "), at };
}

/** What the first difference is, if there is any. */
export function difference(
  base: Entry[],
  branch: Entry[],
  /** The institution an item is about, or the closest one. */
  who: (item: Item) => string | undefined,
): Difference | undefined {
  const count: Record<string, number> = {};
  for (let n = 0; n < Math.max(base.length, branch.length); n++) {
    const [a, b] = [base[n], branch[n]];
    const { kind } = a ?? b;
    count[kind] = (count[kind] ?? 0) + 1;
    const entry = `${kind} ${count[kind]}`;
    if (!b) return { entry, first: ["fehlt"] };
    if (!a) return { entry, first: ["kommt hinzu"] };
    if (a.kind !== b.kind) return { entry, first: ["stattdessen: " + b.kind] };
    const first: string[] = [];
    const length = Math.max(a.items.length, b.items.length);
    for (let i = 0; i < length && first.length < 3; i++) {
      const [was, is] = [a.items[i], b.items[i]];
      if (was && is && same(was, is)) continue;
      const item = was ?? is;
      const { text, at } =
        was && is
          ? changes(was, is)
          : { text: is ? "kommt hinzu" : "fehlt", at: placed(item) };
      const near = who(at);
      first.push(
        `${i + 1}. ${item.op ?? kind}` +
          (item.text === undefined ? "" : ` „${item.text}“`) +
          (item.layer ? ` (${item.layer})` : "") +
          (near ? ", bei " + near : "") +
          ": " +
          text,
      );
    }
    if (first.length) return { entry, first };
  }
}
