// Die Kamera (#171), ohne Browser und ohne zu zeichnen: Die Schriftbreite wird
// geschätzt, und was man trifft, ist hier immer das Nächste. Mit den Namen des
// gezeichneten Bildes prüfen es tests/movement.spec.ts und tests/way.spec.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Journey,
  standing,
  wholeSky,
  type Terrain,
  type Told,
} from "../src/camera.ts";
import { touches } from "../src/lines.ts";
import { atlas } from "../src/model.ts";
import { Skies, type Screen } from "../src/open-sky.ts";
import { gap, type Point } from "../src/point.ts";
import { Nets } from "../src/selection.ts";
import { recordedLines, stepLines } from "../src/surroundings.ts";
import { grown, plain, stressCount } from "./graphs.ts";
import { letters } from "./letters.ts";

const phone = { width: 393, height: 566, foot: 0, narrow: true };
const laptop = { width: 1264, height: 418, foot: 0, narrow: false };
const id = "nordlb";

/** What the camera is told of a map on which this institution was chosen. */
function mapOf(graph = atlas.graph) {
  const { measure } = letters(graph);
  const skies = new Skies(graph, measure);
  const nets = new Nets(graph, measure);
  const recorded = recordedLines(graph);
  return (
    screen: Screen,
    chosen?: string,
    way?: ReturnType<typeof stepLines>,
  ): Terrain => {
    const sky = skies.for(screen);
    const net =
      chosen === undefined
        ? undefined
        : nets.around(
            {
              id: chosen,
              own: recorded.filter((line) => touches(line, chosen)),
              foot: 0,
              way,
            },
            recorded,
            sky,
            screen,
          );
    return { sky, net, screen, calm: true, meant: () => undefined };
  };
}
const today = mapOf();
const middle = ({ screen }: Terrain) => ({
  x: screen.width / 2,
  y: screen.height / 2,
});
/** Where an institution stands on the screen now. */
const at = (journey: Journey, t: Terrain, id: string) =>
  standing(
    { ...t, net: journey.active ? t.net : undefined },
    journey.view,
  ).stand(id);
const near = (a: Point, b: Point, far = 1e-6) =>
  assert.ok(gap(a, b) <= far, `${JSON.stringify(a)}, ${JSON.stringify(b)}`);

/** The camera as the map drives it: it zooms, then picture follows picture. */
class Drive {
  readonly journey = new Journey();
  /** What was reported as chosen, in turn. */
  readonly focused: (string | undefined)[] = [];
  glides = 0;
  landed = 0;
  readonly t: Terrain;
  now = 1000;
  constructor(t: Terrain) {
    this.t = t;
    this.journey.open(t);
    this.rest();
  }
  private hear({ focused, glides }: Told) {
    if (focused) this.focused.push(focused.id);
    if (glides) this.glides++;
  }
  /** One picture, so many milliseconds after the last. */
  picture(pace = 16) {
    this.now += pace;
    const told = this.journey.step(this.t, this.now, pace / 130, false);
    this.hear(told);
    if (told.landed) this.landed++;
    return told.moving;
  }
  rest() {
    for (let i = 0; this.picture(); i++) assert.ok(i < 1000, "Ruht nie");
  }
  zoom(factor: number, on: Point, to = on) {
    this.hear(this.journey.zoom(this.t, factor, on, to));
    this.rest();
  }
  wheel(factor: number, on: Point) {
    this.hear(this.journey.glide(this.t, factor, on, this.now));
  }
  home() {
    this.journey.flyHome(this.t, this.now);
  }
  /** How many times larger than the whole sky all is. */
  get times() {
    return this.journey.view.k / this.t.sky.fit;
  }
  /** Zooms by small steps until all is so many times as large. */
  zoomTo(times: number, on: () => Point) {
    const step = times > this.times ? 1.04 : 1 / 1.04;
    while (Math.abs(Math.log(times / this.times)) > 0.041)
      this.zoom(step, on());
  }
  where = (id: string) => at(this.journey, this.t, id);
}

for (const [stock, map] of [
  ["heute", today],
  [
    "großer Bestand",
    mapOf(
      grown(
        plain(atlas.graph),
        stressCount(atlas.graph.institutions.length, 2000),
      ),
    ),
  ],
] as const)
  for (const [format, screen] of [
    ["Handy", phone],
    ["Rechner", laptop],
  ] as const) {
    const sky = map(screen);
    const chosen = map(screen, id);

    test(`Im Himmel bleibt unter dem Finger, was dort steht: ${stock}, ${format}`, () => {
      for (const star of ["sgvsh", "helaba", id]) {
        const drive = new Drive(sky);
        const on = drive.where(star);
        for (const factor of [1.3, 1.5, 0.9, 1.7, 1.2]) {
          drive.zoom(factor, on);
          near(drive.where(star), on);
        }
        // Two fingers can also move it meanwhile.
        const to = { x: on.x + 12, y: on.y - 9 };
        drive.zoom(1.1, on, to);
        near(drive.where(star), to);
      }
    });

    test(`Umkehren führt zurück: ${stock}, ${format}`, () => {
      for (const t of [sky, chosen]) {
        const drive = new Drive(t);
        const { sky } = t;
        drive.zoom(1.5, middle(t));
        const before = drive.journey.view;
        const on = { x: t.screen.width * 0.4, y: t.screen.height * 0.6 };
        for (const factor of [1.2, 1.3, 1 / 1.3, 1 / 1.2])
          drive.zoom(factor, on);
        const { x, y, k } = drive.journey.view;
        assert.ok(Math.abs(k / before.k - 1) < 1e-9);
        near(
          { x: x * sky.fit, y: y * sky.fit },
          {
            x: before.x * sky.fit,
            y: before.y * sky.fit,
          },
        );
      }
    });

    test(`Herauszoomen endet mit dem ganzen Himmel in der Mitte: ${stock}, ${format}`, () => {
      for (const t of [sky, chosen]) {
        const drive = new Drive(t);
        const on = { x: 30, y: 40 };
        drive.zoom(3, on);
        drive.zoom(1, on, { x: 200, y: 300 });
        for (let i = 0; i < 40; i++) drive.zoom(0.8, on);
        near(drive.journey.view, wholeSky(t.sky));
        assert.equal(drive.journey.view.k, t.sky.fit);
        assert.equal(drive.journey.active && !!t.net, false);
      }
    });

    test(`Wer an der Auswahl heranzoomt, hat sie wieder: ${stock}, ${format}`, () => {
      const drive = new Drive(chosen);
      const { zooms } = chosen.sky;
      drive.zoomTo(zooms.left * 1.1, () => middle(chosen));
      assert.deepEqual(drive.focused, []);
      drive.zoomTo(zooms.left * 0.9, () => middle(chosen));
      assert.deepEqual(drive.focused, [undefined]);
      assert.equal(drive.journey.active, false);
      // Further out they stand too close to tell which one is meant.
      drive.zoomTo(zooms.sky * 0.95, () => drive.where(id));
      assert.deepEqual(drive.focused, [undefined]);
      drive.zoomTo(zooms.sky * 1.2, () => drive.where(id));
      assert.deepEqual(drive.focused, [undefined, id]);
      assert.equal(drive.journey.active, true);
      // All of it comes back into the picture.
      drive.zoomTo(zooms.opens * 1.05, () => drive.where(id));
      near(drive.where(id), middle(chosen), 1);
      assert.equal(drive.journey.focusing, 1);
    });

    test(`Wer anderswo heranzoomt, hat sie nicht wieder: ${stock}, ${format}`, () => {
      const drive = new Drive(chosen);
      const { zooms } = chosen.sky;
      drive.zoomTo(zooms.left * 0.9, () => middle(chosen));
      const { x, y } = drive.where(id);
      const beside = { x: x + 100, y };
      drive.zoomTo(zooms.sky * 1.5, () => beside);
      assert.deepEqual(drive.focused, [undefined]);
      assert.equal(drive.journey.light, 0);
      // It stays left, even if one now turns to it from close by.
      drive.zoomTo(zooms.opens, () => beside);
      drive.zoom(0.9, drive.where(id));
      drive.zoom(1.3, drive.where(id));
      assert.deepEqual(drive.focused, [undefined]);
    });

    test(`Schon im Himmel löst Heranzoomen anderswo die Auswahl: ${stock}, ${format}`, () => {
      const drive = new Drive(chosen);
      const { zooms } = chosen.sky;
      drive.zoomTo(zooms.sky * 1.05, () => middle(chosen));
      const { x, y } = drive.where(id);
      const beside = { x: x + 100, y };
      drive.zoom(1.03, beside);
      assert.deepEqual(drive.focused, [], "Ein Zittern löst nichts");
      drive.zoom(1.1, beside);
      assert.deepEqual(drive.focused, [undefined]);
      assert.equal(drive.glides, 1);
    });
  }

const t = today(laptop, id);
const { zooms } = t.sky;

test("Im Netz bleibt ein Nachbar unter dem Finger", () => {
  const drive = new Drive(t);
  const on = drive.where("hanbg");
  for (const factor of [1.2, 1.3, 0.9]) drive.zoom(factor, on);
  near(drive.where("hanbg"), on);
});

test("Was man trifft, geht vor dem Nächsten", () => {
  // The finger is on a name that reaches from one symbol to that of another.
  for (const [name, far, found] of [
    [id, 90, [undefined, id]],
    ["helaba", 20, [undefined]],
  ] as const) {
    const drive = new Drive({ ...t, meant: () => name });
    drive.zoomTo(zooms.sky * 0.95, () => middle(t));
    drive.zoomTo(zooms.left * 0.9, () => middle(t));
    const { x, y } = drive.where(id);
    drive.zoomTo(zooms.sky * 1.2, () => ({ x: x + far, y }));
    assert.deepEqual(drive.focused, found);
  }
});

test("Von weitem gezielt, ist weiter dieselbe gemeint, auch wenn sie wegrückt", () => {
  // At the edge of the sky nothing else is as close.
  const [star] = [...t.sky.places].sort(([, a], [, b]) => a.x - b.x)[0];
  for (const [far, found] of [
    [60, [undefined, star]],
    [80, [undefined]],
  ] as const) {
    const drive = new Drive(today(laptop, star));
    drive.zoomTo(1, () => middle(t));
    const { x, y } = drive.where(star);
    const on = { x: x - far, y };
    drive.zoomTo(zooms.sky * 1.2, () => on);
    assert.ok(on.x - drive.where(star).x < -70);
    assert.deepEqual(drive.focused, found);
  }
});

test("Ein wenig heraus und wieder heran löst nichts", () => {
  const drive = new Drive(t);
  const on = { x: 200, y: 60 };
  for (const factor of [0.8, 1.25, 0.7, 1.4]) drive.zoom(factor, on);
  assert.deepEqual(drive.focused, []);
  assert.equal(drive.journey.active, true);
});

test("Schieben löst nichts und lässt sich nicht über die Karte hinaus", () => {
  const drive = new Drive(t);
  const on = middle(t);
  for (let i = 0; i < 40; i++)
    drive.zoom(1, on, { x: on.x + 900, y: on.y + 500 });
  assert.deepEqual(drive.focused, []);
  const { left, top } = t.net!.extent;
  near(drive.journey.view, { x: left, y: top });
});

test("Zurück in die Gesamtansicht bringt die Auswahl nur, wer sie sucht", () => {
  const drive = new Drive(t);
  drive.home();
  assert.ok(drive.journey.flying && drive.journey.leaving);
  assert.equal(drive.journey.active, true);
  drive.rest();
  near(drive.journey.view, wholeSky(t.sky));
  assert.equal(drive.landed, 1);
  assert.equal(drive.journey.active, false);
  // The page knows already: it was the one to close it.
  assert.deepEqual(drive.focused, []);
  drive.zoomTo(zooms.sky * 1.2, () => drive.where(id));
  assert.deepEqual(drive.focused, [id]);
});

test("Unterwegs angehalten, ist die Auswahl ebenso weg", () => {
  const drive = new Drive({ ...t, calm: false });
  drive.home();
  for (let i = 0; i < 20; i++) drive.picture();
  assert.ok(drive.journey.flying);
  assert.ok(drive.times < zooms.opens && drive.times > zooms.left);
  drive.zoom(1, middle(t), { x: 640, y: 200 });
  assert.equal(drive.journey.flying, false);
  assert.equal(drive.journey.active, false);
  assert.equal(drive.glides, 1);
  assert.deepEqual([drive.landed, drive.focused], [0, []]);
  // Zooming in at it opens it again, just as at the end of that way.
  drive.zoomTo(zooms.left, () => middle(t));
  drive.zoomTo(zooms.sky * 1.2, () => drive.where(id));
  assert.deepEqual(drive.focused, [id]);
});

test("Eine geschlossene Auswahl findet niemand durch Zoomen wieder", () => {
  const drive = new Drive(t);
  drive.journey.giveUp();
  drive.zoomTo(1.1, () => middle(t));
  drive.zoomTo(zooms.opens, () => drive.where(id));
  assert.deepEqual(drive.focused, []);
  assert.equal(drive.journey.active, false);
  // Its light goes out only once one looks elsewhere.
  assert.equal(drive.journey.light, 1);
  const { x, y } = drive.where(id);
  drive.zoom(1, { x, y }, { x: x + 300, y });
  assert.equal(drive.journey.light, 0);
});

test("Ein Weg steht beim Herauszoomen zuerst ganz in der Mitte", () => {
  const focus = "kreis-paderborn";
  const { stakes } = atlas.assetsNet(focus, []);
  const { steps } = stakes.find(({ target }) => target === "helaba")!;
  const t = today(phone, focus, stepLines(steps));
  const drive = new Drive(t);
  const opened = drive.journey.view;
  drive.zoom(1.8, { x: 60, y: 80 });
  drive.zoom(1, { x: 60, y: 80 }, { x: 130, y: 20 });
  assert.equal(drive.journey.away(t), true);
  drive.zoomTo(opened.k / t.sky.fit, () => ({ x: 60, y: 80 }));
  drive.zoom(opened.k / drive.journey.view.k, { x: 60, y: 80 });
  near(drive.journey.view, opened, 1e-3);
  assert.equal(drive.journey.away(t), false);
});

test("Ein Schritt des Mausrads gleitet, zwei zählen zusammen", () => {
  const drive = new Drive({ ...today(laptop), calm: false });
  const on = { x: 400, y: 150 };
  drive.wheel(1.5, on);
  assert.equal(drive.times, 1);
  drive.picture();
  assert.ok(drive.times > 1 && drive.times < 1.3);
  drive.wheel(1.2, on);
  drive.rest();
  assert.ok(Math.abs(drive.times - 1.8) < 1e-9);
  // Turning back drops what was left.
  drive.wheel(2, on);
  drive.wheel(1 / 1.2, on);
  drive.rest();
  assert.ok(Math.abs(drive.times - 1.5) < 1e-9);
});

test("Wer keine Bewegung möchte, ist gleich da", () => {
  const drive = new Drive(today(laptop));
  drive.wheel(1.5, { x: 400, y: 150 });
  assert.ok(Math.abs(drive.times - 1.5) < 1e-9);
});

test("Ein höherer Bildschirm zeigt dasselbe, ein gedrehter öffnet neu", () => {
  const drive = new Drive(today(phone, id));
  drive.zoom(1.5, { x: 100, y: 100 });
  const { times } = drive;
  const { x, y } = drive.journey.view;
  const taller = today({ ...phone, height: 620 }, id);
  assert.equal(drive.journey.resized(drive.t, taller), true);
  assert.ok(Math.abs(drive.journey.view.k / taller.sky.fit - times) < 1e-9);
  near(drive.journey.view, { x, y });
  const turned = today({ ...phone, width: 566, height: 393 }, id);
  assert.equal(drive.journey.resized(taller, turned), false);
  assert.equal(drive.journey.away(turned), false);
});

test("Ein gespeicherter Platz behält beim Zurückändern der Höhe exakt seinen Maßstab", () => {
  // Native SVBW return failures: same layout and camera center, one ulp
  // from ratio multiplication on each engine, in opposite directions.
  const base = today(phone);
  const terrain = (height: number, fit: number): Terrain => ({
    ...base,
    screen: { ...phone, height },
    sky: { ...base.sky, fit, closest: 20 },
  });
  const samples = [
    {
      fit: 0.5499576232576211,
      taller: 0.556427712943005,
      zoom: 6.875000000000001,
      transit: 3.8254405264831597,
      original: 3.7809586598961453,
      x: -44.38876721131405,
      y: 219.3114116627444,
    },
    {
      fit: 0.5499576232580549,
      taller: 0.5564277129434437,
      zoom: 6.875,
      transit: 3.8254405264861755,
      original: 3.7809586598991274,
      x: -44.38876721108586,
      y: 219.3114116629044,
    },
  ];
  for (const { fit, taller, zoom, transit, original, x, y } of samples) {
    const before = terrain(544, taller);
    const after = terrain(538, fit);
    const journey = new Journey();
    journey.open(before, { x, y, zoom });
    assert.equal(journey.view.k, transit);
    assert.notEqual(transit * (fit / taller), original);
    assert.equal(journey.resized(before, after), true);
    assert.deepEqual(journey.view, { x, y, k: original });
    // The flight has a start to be scaled together with its current camera.
    journey.open(before, { x, y, zoom });
    journey.flyHome({ ...before, calm: false }, 1000);
    assert.equal(journey.resized(before, after), true);
    assert.equal(journey.view.k, transit * (fit / taller));
  }

  // At an unchanged fit, even the divide/multiply round trip is unwanted:
  // a reader's actual zoom may not be an exact product of normalized zoom.
  const { fit, zoom, x, y } = samples[0];
  const before = terrain(538, fit);
  const after = terrain(544, fit);
  const journey = new Journey();
  journey.open(before, { x, y, zoom });
  journey.zoom(before, 1.23, middle(before));
  const camera = journey.view;
  assert.notEqual((camera.k / fit) * fit, camera.k);
  assert.equal(journey.resized(before, after), true);
  assert.deepEqual(journey.view, camera);

  // The explicit open is still clamped before resizing; no larger zoom
  // is restored simply because the screen changed.
  journey.open(before, { x, y, zoom: 100 });
  assert.equal(journey.view.k, before.sky.fit * before.sky.closest);
  const taller = terrain(544, samples[0].taller);
  assert.equal(journey.resized(before, taller), true);
  assert.ok(
    Math.abs(journey.view.k / taller.sky.fit - before.sky.closest) < 1e-9,
  );
});

test("Wird mit dem Verlassen der Kopf niedriger, bleibt alles unter dem Finger", () => {
  const drive = new Drive(today(phone, id));
  drive.zoomTo(zooms.left * 0.9, () => middle(drive.t));
  assert.equal(drive.journey.active, false);
  const before = drive.where(id);
  // The head loses a line, so the map begins that much further up.
  const taller = today({ ...phone, height: phone.height + 44 }, id);
  drive.journey.resized(drive.t, taller, 44);
  const { x, y } = at(drive.journey, taller, id);
  near({ x, y: y - 44 }, before, 1);
});

test("Wird der höhere Himmel dabei größer, bleibt der Stern unter dem Finger", () => {
  const screen = { ...phone, height: 400 };
  const t = today(screen);
  const drive = new Drive(t);
  const on = drive.where("helaba");
  drive.zoom(2, on);
  const before = drive.where("helaba");
  near(before, on);
  const taller = today({ ...screen, height: screen.height + 44 });
  assert.ok(taller.sky.fit > t.sky.fit);
  drive.journey.resized(t, taller, 44);
  const { x, y } = at(drive.journey, taller, "helaba");
  near({ x, y: y - 44 }, before);
  assert.ok(Math.abs(drive.journey.view.k / taller.sky.fit - 2) < 1e-9);
});

test("Bleibt der Himmel gleich groß, bleibt beim niedrigeren Kopf der Stern stehen", () => {
  const screen = { ...phone, height: 566 };
  const t = today(screen);
  const drive = new Drive(t);
  drive.zoom(2, drive.where("helaba"));
  const before = drive.where("helaba");
  const taller = today({ ...screen, height: screen.height + 44 });
  assert.equal(taller.sky.fit, t.sky.fit);
  drive.journey.resized(t, taller, 44);
  const { x, y } = at(drive.journey, taller, "helaba");
  near({ x, y: y - 44 }, before);
});

test("Ein größerer Bildschirm ohne niedrigeren Kopf behält die Kameramitte", () => {
  const screen = { ...phone, height: 400 };
  const t = today(screen);
  const drive = new Drive(t);
  drive.zoom(2, drive.where("helaba"));
  const { x, y } = drive.journey.view;
  const taller = today({ ...screen, height: screen.height + 44 });
  assert.ok(taller.sky.fit > t.sky.fit);
  drive.journey.resized(t, taller);
  near(drive.journey.view, { x, y });
  assert.ok(Math.abs(drive.journey.view.k / taller.sky.fit - 2) < 1e-9);
});

test("Zwei Institutionen gleich nah am Finger: immer dieselbe zählt", () => {
  const drive = new Drive(today(laptop));
  const { sky, screen } = drive.t;
  const places = (ids: string[]) =>
    new Map(ids.map((id) => [id, { x: id === "a" ? -1 : 1, y: 0 }]));
  const net = { ...t.net!, id: "a", net: places(["a", "b"]) };
  const seen = [
    ["a", "b"],
    ["b", "a"],
  ].map((ids) => {
    const journey = new Journey();
    const middle = { x: 0, y: 0 };
    const terrain: Terrain = {
      ...drive.t,
      sky: { ...sky, places: places(ids), middle, fit: 50 },
      net,
    };
    journey.open(terrain, { ...middle, zoom: 6 });
    journey.zoom(terrain, 1.2, { x: screen.width / 2, y: screen.height / 2 });
    return journey.view;
  });
  assert.deepEqual(seen[0], seen[1]);
});

test("Ändert sich beim Rückflug aus einem Weg die Höhe, geht es weiter zur Gesamtansicht", () => {
  const steps = stepLines(
    atlas
      .assetsNet("kreis-paderborn")
      .stakes.find(({ target }) => target === "helaba")!.steps,
  );
  const before = {
    ...today({ ...phone, foot: 120 }, "kreis-paderborn", steps),
    calm: false,
  };
  const after = {
    ...today({ ...phone, height: phone.height + 40 }, "kreis-paderborn", steps),
    calm: false,
  };
  const journey = new Journey();
  journey.open(before);
  journey.flyHome(before, 1000);
  journey.resized(before, after);
  for (let now = 1016; now < 3000; now += 16)
    journey.step(after, now, 16 / 130, false);
  assert.deepEqual(journey.view, wholeSky(after.sky));
  assert.equal(journey.active, false);
});

test("Ändert sich vor dem ersten Bild des Rückflugs die Größe, ändert sich der Maßstab nur einmal", () => {
  const before = { ...today(phone, id), calm: false };
  const after = {
    ...today({ ...phone, width: phone.width - 40 }, id),
    calm: false,
  };
  const journey = new Journey();
  journey.open(before);
  const oldZoom = journey.view.k / before.sky.fit;
  assert.notEqual(before.sky.fit, after.sky.fit);
  journey.flyHome(before, 1000);
  journey.resized(before, after);
  journey.step(after, 1000, 0, false);
  assert.ok(Math.abs(journey.view.k / after.sky.fit - oldZoom) < 1e-9);
});

test("Dreht man während des Rückflugs das Gerät, bleibt die Auswahl verlassen", () => {
  const before = { ...today(phone, id), calm: false };
  const after = {
    ...today({ ...phone, width: phone.height, height: phone.width }, id),
    calm: false,
  };
  const journey = new Journey();
  journey.open(before);
  journey.flyHome(before, 1000);
  journey.step(before, 1200, 1, false);
  assert.ok(journey.flying && journey.leaving);
  journey.resized(before, after);
  for (let now = 1216; now < 3000; now += 16)
    journey.step(after, now, 16 / 130, false);
  assert.deepEqual(journey.view, wholeSky(after.sky));
  assert.equal(journey.active, false);
  assert.equal(journey.flying, false);
  assert.equal(journey.leaving, false);
});
