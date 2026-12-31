import { test } from "node:test";
import assert from "node:assert/strict";
import { Nets } from "../src/selection.ts";
import { Journey, standing, type Terrain } from "../src/camera.ts";
import { Skies, type Screen } from "../src/open-sky.ts";
import { recordedLines } from "../src/surroundings.ts";
import { graph } from "./graphs.ts";
import { letters } from "./letters.ts";

function mapOf(count: number, screen: Screen) {
  const members = Array.from(
    { length: count },
    (_, n) => "Kommune mit einem langen Namen " + n,
  );
  const focus = "Verband";
  const stock = graph(
    [focus, ...members],
    members.map((id) => [id, focus]),
  );
  const { measure } = letters(stock);
  const sky = new Skies(stock, measure).for(screen);
  const own = recordedLines(stock);
  const net = new Nets(stock, measure).around(
    { id: focus, own, foot: screen.foot },
    own,
    sky,
    screen,
  );
  const t: Terrain = { sky, net, screen, calm: true, meant: () => undefined };
  return { net, members, own, t };
}
const screen = { width: 393, height: 545, foot: 28, narrow: true };
test("Dichtes Netz hat jeden einzelnen Nachbarn und eine erreichbare Öffnungsmitte", () => {
  const { net, members, own, t } = mapOf(300, screen);
  assert.ok(net.clouds);
  assert.equal(net.members.size, 300);
  assert.deepEqual(net.lines, own);
  assert.equal(net.net.size, 301);
  assert.ok(net.clouds.clouds.length > 0);
  const journey = new Journey();
  journey.open(t);
  const opened = standing(t, journey.view);
  for (const id of members) {
    const p = opened.stand(id);
    assert.ok(
      p.x >= 0 &&
        p.x <= screen.width &&
        p.y >= 0 &&
        p.y <= screen.height - screen.foot,
      id,
    );
  }
  assert.ok(!journey.away(t));
  const deepest = [...net.clouds.opens].sort(
    (a, b) => b[1].name - a[1].name,
  )[0];
  const target = opened.stand(deepest[0]);
  journey.zoom(t, deepest[1].name * 1.01, target);
  const final = standing(t, journey.view);
  assert.ok(final.z >= deepest[1].name, String(final.z));
  const held = final.stand(deepest[0]);
  assert.ok(Math.hypot(held.x - target.x, held.y - target.y) < 0.00001);
  journey.zoom(t, net.opens / journey.view.k, target);
  assert.ok(!journey.away(t));
  const returned = standing(t, journey.view);
  for (const id of members) {
    const a = opened.stand(id),
      b = returned.stand(id);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.00001, id);
  }
});
test("Kleines Netz bleibt ein gewöhnlicher Kreis", () => {
  const { net } = mapOf(3, screen);
  assert.equal(net.clouds, undefined);
});

import { denseArrangement } from "../src/selection-clouds.ts";
import type { Member } from "../src/circle.ts";
import type { Measure } from "../src/open-sky.ts";

test("Tatsächlicher Mittelpunkt im Nachbarsymbol und zu wenig Textfläche erlauben Wolken auch vor der alten Nahgrenze", () => {
  const members: Member[] = Array.from({ length: 40 }, (_, i) => ({
    id: String(i),
    name: "Ein sehr langer Name " + i,
    owner: true,
    sort: "Weitere Kommunen",
    share: null,
  }));
  const measure: Measure = {
    block: () => ({
      lines: ["Ein sehr langer", "Name", "mit Zusatz", "und Ende"],
      rows: [],
      width: 92,
      height: 56,
    }),
    row: ({ text }) => text.length * 6,
  };
  const old = new Map(members.map((m, i) => [m.id, { x: i * 20, y: -100 }]));
  // The actual text and symbol area overflows but no center lies in another
  // symbol. Keep the old repair at this non-exhausted near limit.
  assert.equal(
    denseArrangement("focus", members, [], old, screen, measure, () => false),
    undefined,
  );
  old.set("1", { x: 13, y: -100 });
  const cloud = denseArrangement(
    "focus",
    members,
    [],
    old,
    screen,
    measure,
    () => false,
  );
  assert.ok(cloud?.clouds.length);
  assert.equal(cloud.at.size, members.length);
  // A center overlap alone, without overflowing room, is not a cloud.
  assert.equal(
    denseArrangement(
      "focus",
      members.slice(0, 2),
      [],
      new Map([...old].slice(0, 2)),
      screen,
      measure,
      () => false,
    ),
    undefined,
  );
});

test("Ein durch fünf Pixel engeres Bild öffnet seine gemessene Wolkenmitte, nicht die alte Kreismitte", () => {
  const { net, t, members } = mapOf(300, screen);
  assert.ok(net.clouds);
  // Same chosen institution, the old ordinary opening before a UI preview
  // takes a few pixels of canvas height. Its opening was the circle center.
  const before = {
    ...t,
    screen: { ...screen, height: screen.height + 5 },
    net: { ...net, clouds: undefined },
  };
  const journey = new Journey();
  journey.open(before);
  assert.equal(journey.resized(before, t), false);
  assert.equal(journey.away(t), false);
  const reopened = standing(t, journey.view);
  for (const id of members) {
    const p = reopened.stand(id);
    assert.ok(
      p.x >= 0 &&
        p.x <= screen.width &&
        p.y >= 0 &&
        p.y <= screen.height - screen.foot,
      id,
    );
  }
  assert.equal(journey.resized(t, before), false);
  assert.equal(journey.away(before), false);
  assert.equal(journey.resized(before, t), false);
  assert.equal(journey.away(t), false);
  // An actually moved or zoomed selection stays where the reader left it,
  // rather than being reset just because the same screen is reported again.
  const target = reopened.stand(members[0]);
  journey.zoom(t, 2, target);
  const moved = { ...journey.view };
  assert.equal(journey.resized(t, t), true);
  assert.deepEqual(journey.view, moved);
});

test("Beim Herauszoomen in der Wolke bleibt der bewegte Anker unter den Fingern", () => {
  const { net, t, members } = mapOf(300, screen);
  const journey = new Journey();
  journey.open(t);
  const mid = { x: screen.width / 2, y: (screen.height - screen.foot) / 2 };
  journey.zoom(t, 1.1, mid);
  const id = members[0];
  const from = standing(t, journey.view).stand(id);
  const to = { x: from.x + 14, y: from.y + 11 };
  journey.zoom(t, net.opens / journey.view.k, from, to);
  const at = standing(t, journey.view).stand(id);
  assert.ok(Math.hypot(at.x - to.x, at.y - to.y) < 1e-5, JSON.stringify(at));
});

test("Eine gespeicherte Wolkenöffnung behält ihre eigene Kameraposition", () => {
  const { net, t } = mapOf(300, screen);
  assert.ok(net.clouds);
  const journey = new Journey();
  journey.open(t);
  const { x, y, k } = journey.view;
  journey.open(t, { x, y, zoom: k / t.sky.fit });
  const shifted = {
    ...t,
    net: { ...net, clouds: { ...net.clouds, middle: { x: 10, y: 20 } } },
  };
  assert.equal(journey.canReopenCloud(t, shifted), false);
});

test("Von der unberührten direkten Wolke zum berechneten Kreis bleibt der alte freie Kopf erhalten", () => {
  const { net, t } = mapOf(300, { ...screen, foot: 0 });
  assert.ok(net.clouds);
  const ordinary = { ...t, screen, net: { ...net, clouds: undefined } };
  const journey = new Journey();
  journey.open(t);
  const opened = { ...journey.view };
  assert.ok(journey.reopenCloud(t, ordinary, opened, true));
  const stand = standing(ordinary, journey.view).stand(net.id);
  assert.ok(Math.abs(stand.y - screen.height / 2) < 1e-6);
  assert.ok(journey.ordinaryOpeningAt(ordinary));
  assert.ok(journey.reopenCloud(ordinary, t));
  assert.deepEqual(journey.view, opened);
});

test("Die Kopfausnahme gilt nicht für echte Bewegungen, gespeichertes Zurück oder andere Größen", () => {
  const { net, t } = mapOf(300, { ...screen, foot: 0 });
  const ordinary = { ...t, screen, net: { ...net, clouds: undefined } };
  const journey = new Journey();
  journey.open(t);
  journey.zoom(t, 1.1, { x: 100, y: 120 });
  const moved = { ...journey.view };
  assert.equal(journey.reopenCloud(t, ordinary, moved, true), false);
  assert.deepEqual(journey.view, moved);
  journey.open(t);
  const saved = { ...journey.view };
  journey.open(t, { x: saved.x, y: saved.y, zoom: saved.k / t.sky.fit });
  assert.equal(journey.reopenCloud(t, ordinary, journey.view, true), false);
  journey.open(t);
  const resized = {
    ...ordinary,
    screen: { ...screen, height: screen.height + 5 },
  };
  assert.ok(journey.reopenCloud(t, resized, journey.view, true));
  assert.ok(
    Math.abs(
      standing(resized, journey.view).stand(net.id).y -
        (resized.screen.height - resized.screen.foot) / 2,
    ) < 1e-6,
  );
  journey.open(t);
  assert.ok(journey.reopenCloud(t, ordinary));
  assert.ok(
    Math.abs(
      standing(ordinary, journey.view).stand(net.id).y -
        (screen.height - screen.foot) / 2,
    ) < 1e-6,
  );
  const otherOrdinary = { ...ordinary, screen: { ...screen, foot: 0 } };
  assert.equal(
    journey.reopenCloud(ordinary, otherOrdinary, journey.view, true),
    false,
  );
});
