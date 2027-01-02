// Was das Malen aus einem Einzelbild macht (#166), ohne Browser: Die Ebenen
// schreiben hier nur mit. Ob das Bild der ganzen Karte gleich bleibt, prüft
// das Vergleichswerkzeug, siehe docs/kartenvergleich.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Frame, Item, Label, Selection } from "../src/frame.ts";
import { Painter } from "../src/paint.ts";
import type { Sprites } from "../src/sprites.tsx";
import type { Line } from "../src/surroundings.ts";

/** Only the browser has paths. This one remembers where it leads. */
class Path {
  points: [number, number][] = [];
  rectangles: [number, number, number, number][] = [];
  moveTo = (x: number, y: number) => void this.points.push([x, y]);
  lineTo = this.moveTo;
  rect = (x: number, y: number, w: number, h: number) =>
    void this.rectangles.push([x, y, w, h]);
}
Object.assign(globalThis, { Path2D: Path });

type Call = { op: string; args: unknown[] } & Record<string, unknown>;
/** A layer that writes down each command, with all that was set before it. */
function layer() {
  const calls: Call[] = [];
  const state: Record<string, unknown> = { canvas: { width: 0, height: 0 } };
  const ctx = new Proxy(state, {
    get: (_, op: string) =>
      op in state
        ? state[op]
        : (...args: unknown[]) => {
            if (op === "setLineDash") state.dash = args[0];
            else calls.push({ op, args, ...state });
            if (op === "createLinearGradient") return { addColorStop() {} };
          },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}
const sprites = {
  symbols: new Map([["Bank", "Zeichen"]]),
  stars: new Map([["Bank", "Stern"]]),
  clouds: ["kühl", "warm"],
} as unknown as Sprites;

/** Paints on layers that begin empty with each picture. */
function painting() {
  const [below, above] = [layer(), layer()];
  const painter = new Painter(below.ctx, above.ctx);
  painter.size(400, 600, 2);
  painter.dress(sprites);
  return {
    painter,
    below: below.calls,
    above: above.calls,
    paint(frame: Frame, step = 1) {
      below.calls.length = above.calls.length = 0;
      return painter.paint(frame, step);
    },
  };
}

const item = (id: string, x: number, y: number, more = {}): Item => ({
  id,
  x,
  y,
  alpha: 1,
  rank: 0,
  clear: 1,
  size: 0,
  ...more,
});
/** A name of one line in the middle under its star. */
const name = ({ id, x, y }: Item): Label => ({
  left: x - 30,
  right: x + 30,
  top: y + 10,
  bottom: y + 24,
  lines: [id],
  rows: [],
  align: "center",
});
/** The open sky with these stars, and names for some of them. */
function sky(items: Item[], named: Item[] = [], more: Partial<Frame> = {}) {
  const labels = new Map(named.map((item) => [item, name(item)]));
  return {
    screen: { width: 400, height: 600, foot: 0, narrow: true },
    sky: { clouds: [], fit: 1, sparse: false, degree: () => 3 },
    institutions: new Map(
      items.map(({ id }) => [id, { id, short: id, kind: "Bank" }]),
    ),
    shown: { recorded: [], own: [] },
    lanes: new Map(),
    camera: { x: 0, y: 0, k: 1 },
    active: false,
    focusing: 0,
    light: 0,
    morph: 0,
    positions: new Map(items.map(({ id, x, y }) => [id, { x, y }])),
    items,
    labels,
    names: [...labels.values()],
    figures: [],
    clear: new Map(),
    ...more,
  } as Frame;
}
const texts = (calls: Call[]) =>
  calls
    .filter(({ op }) => op === "fillText")
    .map(({ args, globalAlpha }) => [args[0], globalAlpha]);

test("ein Name blendet ein und klingt ohne Platz erst nach und nach ab", () => {
  const { painter, paint, above } = painting();
  const lbbw = item("lbbw", 200, 300);
  assert.equal(painter.shows("lbbw"), false);
  assert.equal(paint(sky([lbbw], [lbbw]), 0.25), true);
  assert.deepEqual(texts(above), [["lbbw", 0.25]]);
  assert.equal(painter.shows("lbbw"), true);
  assert.equal(paint(sky([lbbw], [lbbw]), 0.75), true);
  assert.equal(paint(sky([lbbw], [lbbw]), 0.75), false);
  assert.deepEqual(texts(above), [["lbbw", 1]]);
  // It has no place any more, but coming back it would go on from there.
  assert.equal(paint(sky([lbbw]), 0.5), true);
  assert.equal(painter.shows("lbbw"), true);
  paint(sky([lbbw]), 0.5);
  assert.equal(painter.shows("lbbw"), false);
});

test("ohne Bewegung steht alles mit dem ersten Bild", () => {
  const { paint, above } = painting();
  const lbbw = item("lbbw", 200, 300, { size: 28 });
  paint(sky([lbbw], [lbbw]));
  assert.deepEqual(texts(above), [["lbbw", 1]]);
  assert.equal(paint(sky([lbbw], [lbbw])), false);
});

test("nur der nahe Namensumriss spart den eigenen Symbolkörper aus", () => {
  const { paint, above } = painting();
  const own = item("nah", 200, 300, { size: 28 });
  const other = item("fern", 300, 400, { size: 28 });
  const near: Label = { ...name(own), rows: [{ text: "Zeile" }] };
  const far = { ...name(other), top: other.y + 20, bottom: other.y + 34 };
  paint(
    sky([own, other], [], {
      labels: new Map([
        [own, near],
        [other, far],
      ]),
    }),
  );
  const calls = above.filter(({ op }) =>
    ["save", "clip", "strokeText", "restore", "fillText"].includes(op),
  );
  assert.deepEqual(
    calls.map(({ op }) => op),
    [
      "save",
      "clip",
      "strokeText",
      "restore",
      "fillText",
      "strokeText",
      "fillText",
      "strokeText",
      "fillText",
    ],
  );
  const [path, rule] = calls[1].args as [Path, CanvasFillRule];
  assert.equal(rule, "evenodd");
  assert.deepEqual(path.rectangles[0], [0, 0, 400, 600]);
  assert.ok(path.rectangles.length > 1);
  assert.deepEqual(
    calls.filter(({ op }) => op === "fillText").map(({ args }) => args[0]),
    ["nah", "Zeile", "fern"],
  );
});

test("ein Name am Bildrand erhält den ganzen Umriss, wenn sein Symbol ausgeblendet ist", () => {
  const { paint, above } = painting();
  const outside = item("außerhalb", 200, -2, { size: 28 });
  paint(sky([outside], [outside]));
  assert.equal(above.find(({ op }) => op === "drawImage")?.globalAlpha, 0);
  assert.deepEqual(
    above
      .filter(({ op }) => ["clip", "strokeText", "fillText"].includes(op))
      .map(({ op }) => op),
    ["strokeText", "fillText"],
  );
});

test("ein Stern wächst nach und nach in sein Zeichen", () => {
  const { paint, above } = painting();
  const lbbw = item("lbbw", 200, 300, { size: 28 });
  const images = () =>
    above.filter(({ op }) => op === "drawImage").map(({ args }) => args[0]);
  // On a phone 40 pixels are the whole way, so 28 take three such steps.
  assert.equal(paint(sky([lbbw]), 0.25), true);
  assert.deepEqual(images(), ["Stern", "Zeichen"]);
  paint(sky([lbbw]), 0.25);
  assert.deepEqual(images(), ["Zeichen"]);
  assert.equal(paint(sky([lbbw]), 0.25), true);
  assert.equal(paint(sky([lbbw]), 0.25), false);
});

test("wer außerhalb des Bildes ist, bleibt so weit eingeblendet, wie er war", () => {
  const { painter, paint, above } = painting();
  const lbbw = item("lbbw", 200, 300);
  paint(sky([lbbw], [lbbw]), 0.5);
  assert.equal(paint(sky([]), 1), false);
  assert.equal(painter.shows("lbbw"), true);
  paint(sky([lbbw], [lbbw]), 0.25);
  assert.deepEqual(texts(above), [["lbbw", 0.75]]);
});

test("die Wichtigste liegt obenauf, und kein Strich geht durch ihren Namen", () => {
  const { paint, above, below } = painting();
  const [first, second] = [item("lbbw", 200, 300), item("bw", 204, 300)];
  paint(sky([first, second], [first]));
  const stars = above.filter(({ op }) => op === "drawImage");
  const middle = ({ args }: Call) =>
    (args[1] as number) + (args[3] as number) / 2;
  assert.deepEqual(stars.map(middle), [204, 200]);
  const hole = below.find(({ op }) => op === "roundRect")!;
  assert.deepEqual(hole.args, [170, 310, 60, 14, 4]);
  assert.equal(hole.globalCompositeOperation, "destination-out");
});

const line = (source: string, target: string, style: Line["style"]): Line => ({
  id: source + ">" + target,
  source,
  target,
  kind: "Trägerschaft",
  style,
  name: `${source} → ${target}`,
  share: null,
});
/** The net around the first with a line to each other one. */
function net([center, ...others]: Item[], style: Line["style"]) {
  const own = others.map(({ id }) => line(center.id, id, style));
  const box = { left: 0, right: 0, top: 0, bottom: 0 };
  const selection: Selection = {
    id: center.id,
    members: new Map(others.map(({ id }) => [id, 1])),
    own,
    lines: own,
    figures: new Map(),
    net: new Map(),
    extent: box,
    k0: 1,
    opens: 5,
    roomy: 1,
    sides: [0],
  };
  return { selection, shown: { recorded: own, own, focus: center.id } };
}

test("die Linien der Auswahl leuchten und enden mit ihrer Spitze vor dem Zeichen", () => {
  const { paint, below } = painting();
  const items = [item("lbbw", 200, 300), item("bw", 200, 100, { size: 28 })];
  const open = { active: true, focusing: 1, light: 1, morph: 1 };
  paint(sky(items, [], { ...net(items, "computed"), ...open }));
  const [way, head] = below.filter(({ op }) => op === "stroke");
  assert.equal(way.globalAlpha, 0.85);
  assert.deepEqual(way.dash, [6, 4]);
  // 16 pixels before the middle of a symbol of 28.
  assert.deepEqual((head.args[0] as Path).points[1], [200, 116]);
});

test("nach dem Lösen bleibt von der Auswahl nur ein schwaches Licht ohne Spitzen", () => {
  const { paint, below } = painting();
  const items = [item("lbbw", 200, 300), item("bw", 200, 100)];
  const strokes = (light: number) => {
    paint(sky(items, [], { ...net(items, "recorded"), light }));
    return below
      .filter(({ op }) => op === "stroke")
      .map(({ globalAlpha }) => globalAlpha);
  };
  // The line of the sky, and the light above it.
  assert.deepEqual(strokes(1), [0.045, 0.65]);
  assert.deepEqual(strokes(0), [0.045]);
});

test("solange die Zeichen fehlen, stehen nur die Linien da", () => {
  const [below, above] = [layer(), layer()];
  const painter = new Painter(below.ctx, above.ctx);
  painter.size(400, 600, 2);
  const items = [item("lbbw", 200, 300), item("bw", 200, 100)];
  const frame = sky(items, items, { ...net(items, "recorded") });
  painter.paint(frame, 1);
  assert.equal(below.ctx.canvas.width, 800);
  assert.equal(below.calls.filter(({ op }) => op === "stroke").length, 1);
  assert.deepEqual(
    above.calls.map(({ op }) => op),
    ["setTransform", "clearRect"],
  );
  painter.dress(sprites);
  painter.paint(frame, 1);
  assert.equal(texts(above.calls).length, 2);
});

test("der Filter dimmt Sterne am Platz und zeichnet nur Linien zur Wahl", () => {
  const { paint, below, above } = painting();
  const bank = item("bank", 70, 165, { highlight: "chosen" });
  const neighbor = item("nachbar", 190, 160, { highlight: "near" });
  const rest = item("rest", 315, 160, { highlight: "faded" });
  const recorded = [
    { id: "sichtbar", source: "bank", target: "nachbar", kind: "Trägerschaft" },
    {
      id: "ausgeblendet",
      source: "nachbar",
      target: "rest",
      kind: "Trägerschaft",
    },
  ] as Line[];
  const items = [bank, neighbor, rest];
  const plain = sky(
    items.map(({ highlight: _, ...star }) => star),
    [],
    {
      shown: { recorded, own: [] },
    },
  );
  const stars = () =>
    above
      .filter(({ op }) => op === "drawImage")
      .map(({ args, globalAlpha }) => ({
        args,
        globalAlpha: Number(globalAlpha),
      }));
  paint(plain);
  const ordinary = stars();
  paint(
    sky(items, [], {
      shown: plain.shown,
      highlight: {
        chosen: new Set(["bank"]),
        near: new Set(["nachbar"]),
      },
    }),
  );
  const filtered = stars();
  assert.deepEqual(
    filtered.map(({ args }) => args),
    ordinary.map(({ args }) => args),
  );
  assert.ok(filtered[0].globalAlpha < filtered[1].globalAlpha);
  assert.ok(filtered[1].globalAlpha < filtered[2].globalAlpha);
  const strokes = below.filter(({ op }) => op === "stroke");
  assert.deepEqual((strokes[0].args[0] as Path).points, [
    [bank.x, bank.y],
    [neighbor.x, neighbor.y],
  ]);
});
