// Where a change of the picture is wanted, only names may differ: what has to
// stay as it was, and which names are new, on another side or gone.
import { hubDegree } from "../../src/stars.ts";
import { overlaps, type Rect } from "../../src/point.ts";
import type { Entry, Item, Path } from "./difference.ts";
import type { Stage } from "./stage.ts";

export type Change = {
  what: "neu" | "versetzt" | "weg";
  id: string;
  name: string;
  /** What it is on the map, apart from its name. */
  as: string;
  step: string;
};

/** Heads of arrows end before names, so only the lines themselves are kept. */
function bare({ ops, at }: Path): Path {
  const kept: number[] = [];
  let next = 0;
  for (const part of ops.split(/(?=M)/)) {
    if (/^ML$/.test(part)) kept.push(...at.slice(next, next + 4));
    next += 2 * part.length;
  }
  return { ops: "ML".repeat(kept.length / 4), at: kept };
}
function still(item: Item): Item[] {
  const { op, layer, image } = item;
  if (!op || op === "clearRect" || op === "fillRect") return [item];
  if (op === "drawImage" && String(image).startsWith("Wolke")) return [item];
  if (op !== "stroke" || layer !== "unten") return [];
  const path = bare(item.path as Path);
  return path.at.length ? [{ ...item, path }] : [];
}

/**
 * What doesn't depend on names: the lines between all who stand there, the
 * camera and what is chosen. A name that fades in only takes more pictures of
 * the same.
 */
export function apartFromNames(entries: Entry[]): Entry[] {
  const found: Entry[] = [];
  let last = "";
  for (const { kind, items } of entries) {
    if (kind === "Szene" || kind === "Treffer") continue;
    const kept =
      kind === "Bild"
        ? items.flatMap(still)
        : kind === "Zurück"
          ? items.slice(0, 1)
          : items;
    const now = kind + JSON.stringify(kept);
    if (now !== last) found.push({ kind, items: kept });
    last = now;
  }
  return found;
}
/** Where those stand that both states report at rest. */
export const standing = (stages: Stage[]): Entry[][] =>
  stages.map(({ scene }) => [
    {
      kind: "Szene",
      items: scene.institutions
        .filter(({ id }) =>
          stages.every((s) => s.scene.institutions.some((n) => n.id === id)),
        )
        .map(({ id, x, y }) => ({ id, x, y }))
        // Around a selection, the order tells who has a name.
        .sort((a, b) => (a.id < b.id ? -1 : 1)),
    },
  ]);

type Told = Map<string, { side?: number; as: string; box?: Rect }>;
/** The names of the picture at rest, each with its side. */
export function namesOf({ scene, picture, degree }: Stage): Told {
  const { sides } = picture.place().texts!;
  return new Map(
    scene.institutions.flatMap(({ id, name, symbol, pale }) => {
      if (!name) return [];
      const hub = degree(id) >= hubDegree;
      const as =
        (scene.focus ? (pale ? "blass, " : "am Netz, ") : "") +
        (hub ? "Knotenpunkt" : "Institution") +
        (symbol ? " mit Zeichen" : " als Stern");
      return [[id, { side: sides.get(id), as, box: name }]];
    }),
  );
}

/** What stands in this state where a name has gone. */
export function instead({ scene }: Stage, id: string, box: Rect) {
  const all = scene.institutions;
  const symbol = all.find((n) => n.id === id)?.symbol;
  const there = all.filter(({ id: other, name, symbol, size, x, y }) => {
    const r = symbol ? size / 2 : 5;
    const mark = { left: x - r, right: x + r, top: y - r, bottom: y + r };
    return (
      other !== id && (overlaps(mark, box) || (name && overlaps(name, box)))
    );
  });
  return { symbol, there: there.map((n) => n.id) };
}

export function changesOf(
  was: Told,
  is: Told,
  name: (id: string) => string,
  step: string,
  /** What became of one whose name is gone, and who has its room. */
  now: (id: string, box?: Rect) => string = () => "",
): Change[] {
  const found: Change[] = [];
  const add = (what: Change["what"], id: string, as: string) =>
    found.push({ what, id, as, name: name(id), step });
  for (const [id, { side, as }] of is)
    if (!was.has(id)) add("neu", id, as);
    else if (was.get(id)!.side !== side) add("versetzt", id, as);
  for (const [id, { as, box }] of was)
    if (!is.has(id)) add("weg", id, as + now(id, box));
  return found;
}
