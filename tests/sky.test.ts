import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import type { Point } from "../src/point.ts";
import { direction, sky } from "../src/sky.ts";
import { graph, reversed } from "./graphs.ts";

const seat = (id: string) => direction(atlas.profile(id).lands);
const nowhere = () => undefined;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mean = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;
const whole = sky(atlas.graph, 1.8, seat);

test("Derselbe Bestand ergibt unabhängig von der Reihenfolge denselben Himmel", () => {
  assert.deepEqual(
    [...sky(reversed(atlas.graph), 1.8, seat).positions].sort(),
    [...whole.positions].sort(),
  );
});

test("Verbundene Institutionen stehen näher beieinander als unverbundene", () => {
  const { positions, neighbors } = whole;
  const linked = [...neighbors].flatMap(([id, others]) =>
    [...others].map((o) => distance(positions.get(id)!, positions.get(o)!)),
  );
  const all = [...positions.values()];
  const any = all.flatMap((a, i) =>
    all.slice(i + 1).map((b) => distance(a, b)),
  );
  assert.ok(mean(linked) < mean(any) / 2.5, `${mean(linked)} ${mean(any)}`);
});

test("Wer nur eine Verbindung hat, steht bei seiner Institution", () => {
  const { positions, neighbors, box } = whole;
  const width = box.right - box.left;
  for (const [id, others] of neighbors)
    if (others.size === 1) {
      const [sun] = others;
      const way = distance(positions.get(id)!, positions.get(sun)!);
      assert.ok(way < width / 8, `${id} → ${sun}: ${way} von ${width}`);
    }
});

test("Der Sitz zieht sanft in die Richtung seines Landes", () => {
  const free = sky(atlas.graph, 1.8, nowhere).positions;
  const north = (positions: Map<string, Point>, land: string) =>
    mean(
      atlas.graph.institutions
        .filter(({ id }) => atlas.profile(id).lands.includes(land))
        .map(({ id }) => positions.get(id)!.y),
    );
  // Up on the screen is a smaller number.
  assert.ok(north(whole.positions, "sh") < north(whole.positions, "by"));
  assert.ok(north(whole.positions, "mv") < north(whole.positions, "bw"));
  assert.notDeepEqual([...free], [...whole.positions]);
});

test("Ohne eigenen Sitz steht eine Institution bei dem Land, mit dem sie verbunden ist", () => {
  for (const aspect of [0.75, 1.8]) {
    const { positions, neighbors, box } = sky(atlas.graph, aspect, seat);
    /** Its place as a share of the whole width and height. */
    const at = (id: string) => {
      const { x, y } = positions.get(id)!;
      return {
        x: (x - box.left) / (box.right - box.left),
        y: (y - box.top) / (box.bottom - box.top),
      };
    };
    const landsOf = (id: string) => atlas.profile(id).lands;
    const middle = (land: string) => {
      const all = atlas.graph.institutions
        .filter(({ id }) => landsOf(id).join() === land)
        .map(({ id }) => at(id));
      return { x: mean(all.map((p) => p.x)), y: mean(all.map((p) => p.y)) };
    };
    let count = 0;
    for (const [id, others] of neighbors) {
      if (landsOf(id).length || others.size < 2) continue;
      const lands = new Set([...others].flatMap(landsOf));
      if (lands.size !== 1) continue;
      count++;
      const away = distance(at(id), middle([...lands][0]));
      assert.ok(away < 0.2, `${id}: ${away.toFixed(2)}`);
    }
    assert.ok(count > 5);
  }
});

test("Ohne belegtes Land gibt es keine Richtung, mehrere Sitze mitteln sich", () => {
  assert.equal(direction([]), undefined);
  assert.equal(direction(["unbekannt"]), undefined);
  const [nw, ni, both] = [["nw"], ["ni"], ["nw", "ni"]].map((lands) =>
    direction(lands)!,
  );
  assert.ok(Math.abs(both.x - (nw.x + ni.x) / 2) < 1e-9);
});

test("Auch kleinste und unverbundene Bestände ergeben einen Himmel", () => {
  for (const sample of [
    graph([], []),
    graph(["a"], []),
    graph(["a", "b", "c"], []),
    graph(["a", "b"], [["a", "b"]]),
    graph(["a", "b", "c"], [["a", "b"]]),
  ]) {
    const { positions } = sky(sample, 0.75, nowhere);
    assert.equal(positions.size, sample.institutions.length);
    for (const { x, y } of positions.values())
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
  }
});

test("Auch ein Netz um eine einzige Institution hat eine Ausdehnung", () => {
  const others = ["b", "c", "d", "e", "f"];
  const { positions } = sky(
    graph(
      ["a", ...others],
      others.map((id) => [id, "a"]),
    ),
    1.8,
    () => undefined,
  );
  const list = [...positions.values()];
  list.forEach((p, i) => {
    for (const q of list.slice(i + 1))
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 0.3);
  });
});
