// Die Anordnung eines Wegs wie auf der Karte (#116), ohne Browser: Die
// Schriftbreite wird hier großzügig geschätzt, tests/way.spec.ts misst die schwierigsten nach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, hyphenated, stepFigure } from "../src/model.ts";
import {
  estimateWidth,
  layoutWay,
  type WayBox,
  type WayLayout,
} from "../src/way-layout.ts";

/**
 * What is left for the way below the header and above its result, as measured
 * in the browser. On a phone a name of two lines in the header takes 18 px.
 */
const phone = { width: 393, height: 427 };
const desktop = { width: 1264, height: 339 };
/** The sentence about what counts elsewhere takes this much more. */
const sentence = { 393: 34, 1264: 19 } as const;

const meet = (a: WayBox, b: WayBox) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
  Math.abs(a.y - b.y) < (a.height + b.height) / 2;

/** Whether a piece of a line runs through a box. */
function crosses(
  a: { x: number; y: number },
  b: { x: number; y: number },
  box: WayBox,
) {
  for (let i = 1; i < 40; i++) {
    const x = a.x + ((b.x - a.x) * i) / 40,
      y = a.y + ((b.y - a.y) * i) / 40;
    if (
      Math.abs(x - box.x) < box.width / 2 - 1 &&
      Math.abs(y - box.y) < box.height / 2 - 1
    )
      return true;
  }
  return false;
}

/** Nothing covers anything, everything lies in the picture. */
function check(layout: WayLayout, area: typeof phone, what: string) {
  const symbol = (id: string) => ({
    ...layout.symbols.get(id)!,
    width: layout.symbol,
    height: layout.symbol,
  });
  const nodes = [...layout.symbols.keys()].flatMap((id) => [
    { id, box: symbol(id) as WayBox },
    { id, box: layout.names.get(id)! as WayBox },
  ]);
  const figures = layout.lines.flatMap((l) => (l.figure ? [l.figure] : []));
  const boxes = [...nodes.map((n) => n.box), ...figures];
  boxes.forEach((box, i) => {
    assert.ok(
      box.x - box.width / 2 >= 0 &&
        box.x + box.width / 2 <= area.width &&
        box.y - box.height / 2 >= 0 &&
        box.y + box.height / 2 <= area.height,
      what + ": außerhalb des Bildes",
    );
    for (const other of boxes.slice(i + 1))
      assert.ok(!meet(box, other), what + ": überdeckt");
  });
  // The arrow at the end of a line points the way the whole way runs.
  const ahead = layout.direction === "down" ? "y" : "x";
  for (const { points } of layout.lines)
    assert.ok(
      points.at(-1)![ahead] - points.at(-2)![ahead] >= 8,
      what + ": Pfeil zeigt zurück",
    );
  // Not even the line of an institution itself runs through its name.
  for (const line of layout.lines)
    for (let i = 1; i < line.points.length; i++) {
      const [a, b] = [line.points[i - 1], line.points[i]];
      for (const [id, name] of layout.names)
        assert.ok(!crosses(a, b, name), what + ": Linie durch Namen " + id);
      for (const id of layout.symbols.keys())
        if (id !== line.from && id !== line.to)
          assert.ok(!crosses(a, b, symbol(id)), what + ": Linie durch " + id);
    }
}

/** A way that cannot fit still has a complete, larger, movable picture. */
function checkInArea(layout: WayLayout, area: typeof phone, what: string) {
  if (layout.fits) {
    check(layout, area, what);
  } else {
    assert.ok(
      layout.width >= area.width &&
        layout.height >= area.height &&
        (layout.width > area.width || layout.height > area.height),
      what + ": kein größerer Ausschnitt zum Verschieben",
    );
    check(layout, layout, what);
  }
}

const arrange = (
  steps: { from: string; to: string; figure?: string }[],
  area: typeof phone,
  name: (id: string) => string = (id) => id,
) => {
  const ids = [...new Set(steps.flatMap((s) => [s.from, s.to]))];
  return layoutWay(
    ids.map((id) => ({ id, name: name(id) })),
    steps,
    area,
    estimateWidth,
  );
};

const chain = [
  { from: "Oben", to: "Mitte", figure: "100,00 %" },
  { from: "Mitte", to: "Unten", figure: "90,00 %" },
];

test("Am Handy steht die obere Institution oben, am Rechner links", () => {
  const down = arrange(chain, phone);
  const right = arrange(chain, desktop);
  for (const id of ["Oben", "Mitte", "Unten"]) assert.ok(down.symbols.get(id));
  assert.equal(down.direction, "down");
  assert.ok(down.symbols.get("Oben")!.y < down.symbols.get("Mitte")!.y);
  assert.ok(down.symbols.get("Mitte")!.y < down.symbols.get("Unten")!.y);
  assert.equal(right.direction, "right");
  assert.ok(right.symbols.get("Oben")!.x < right.symbols.get("Mitte")!.x);
  assert.ok(right.symbols.get("Mitte")!.x < right.symbols.get("Unten")!.x);
  check(down, phone, "Kette am Handy");
  check(right, desktop, "Kette am Rechner");
});

test("Zwei Wege zum selben Ziel verzweigen sich und laufen dort zusammen", () => {
  const fork = [
    { from: "Land", to: "Holding", figure: "100,00 %" },
    { from: "Holding", to: "Bank", figure: "3,66 %" },
    { from: "Land", to: "Bank", figure: "54,45 %" },
  ];
  for (const area of [phone, desktop]) {
    const layout = arrange(fork, area);
    assert.ok(layout.fits);
    check(layout, area, "Gabel");
    const [, , direct] = layout.lines;
    // The direct line bends around the station between.
    assert.ok(direct.points.length > 2);
    assert.deepEqual(direct.points.at(-1), layout.lines[1].points.at(-1));
  }
});

test("Alle Wege im Bestand stehen am Handy und am Rechner überdeckungsfrei im Bild oder auf der größeren Fläche", () => {
  const ways = new Map<
    string,
    {
      steps: { from: string; to: string; figure?: string }[];
      elsewhere: boolean;
    }
  >();
  for (const { id } of atlas.graph.institutions)
    for (const sight of ["influenceNet", "assetsNet"] as const) {
      const net = atlas[sight](id, []);
      for (const { source, target, steps, elsewhere } of net.stakes)
        ways.set(`${sight} ${source} ${target}`, {
          elsewhere: elsewhere.length > 0,
          steps: steps.map((step) => ({
            from: step.from,
            to: step.to,
            figure: step.share ? stepFigure(step) : undefined,
          })),
        });
      for (const { source, target, open } of net.supported)
        if (open)
          ways.set(`${sight} ${source} ${target}`, {
            elsewhere: false,
            steps: [{ from: source, to: target, figure: "offen" }],
          });
    }
  assert.ok(ways.size > 3000);
  for (const [key, { steps, elsewhere }] of ways)
    for (const full of [phone, desktop]) {
      const less = elsewhere ? sentence[full.width as 393 | 1264] : 0;
      const area = { width: full.width, height: full.height - less };
      const layout = arrange(steps, area, (id) =>
        hyphenated(atlas.profile(id).short),
      );
      checkInArea(layout, area, `${area.width}: ${key}`);
    }
});

test("Auch der tiefe verzweigte Weg der Sparkasse Saarbrücken zur Bürgschaftsbank bleibt vollständig und überdeckungsfrei", () => {
  const way = atlas
    .assetsNet("sparkasse-saarbruecken", [])
    .stakes.find(({ target }) => target === "buergschaftsbank-saarland");
  assert.ok(way);
  const steps = way.steps.map((step) => ({
    from: step.from,
    to: step.to,
    figure: step.share ? stepFigure(step) : undefined,
  }));
  const ids = [...new Set(steps.flatMap((step) => [step.from, step.to]))];
  assert.ok(ids.includes("sparkassen-srv"));
  assert.ok(ids.length >= 8);
  assert.ok(steps.length >= 9);
  const layout = arrange(steps, phone, (id) =>
    hyphenated(atlas.profile(id).short),
  );
  assert.deepEqual(new Set(layout.symbols.keys()), new Set(ids));
  assert.deepEqual(new Set(layout.names.keys()), new Set(ids));
  assert.deepEqual(
    layout.lines.map(({ from, to }) => ({ from, to })),
    steps.map(({ from, to }) => ({ from, to })),
  );
  for (const [i, step] of steps.entries())
    if (step.figure) assert.ok(layout.lines[i].figure);
  checkInArea(layout, phone, "Sparkasse Saarbrücken → Bürgschaftsbank");
});

test("Passt ein Weg nirgends, bleibt er überdeckungsfrei und größer als das Bild", () => {
  const long = Array.from({ length: 30 }, (_, i) => ({
    from: "n" + i,
    to: "n" + (i + 1),
    figure: "100,00 %",
  }));
  const layout = arrange(long, phone);
  assert.ok(!layout.fits);
  assert.ok(layout.height > phone.height);
  checkInArea(layout, phone, "lange Kette");
});
