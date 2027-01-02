import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAtlas } from "../src/atlas.ts";
import { atlas } from "../src/model.ts";
import { Skies } from "../src/open-sky.ts";
import type { Point } from "../src/point.ts";
import { seatAnchor } from "../src/seat-anchor.ts";
import { direction, sky } from "../src/sky.ts";
import { evidence, example } from "./example.ts";
import { graph } from "./graphs.ts";
import { letters } from "./letters.ts";

function assertPoint(point: Point | undefined, x: number, y: number) {
  assert.ok(point);
  assert.ok(Math.abs(point.x - x) < 1e-10, `x: ${point.x} statt ${x}`);
  assert.ok(Math.abs(point.y - y) < 1e-10, `y: ${point.y} statt ${y}`);
}

test("Die beiden NRW-Verbände erhalten ihre amtlichen Ortspunkte", () => {
  // VG250: Münster 05515000 (7.626804 E, 51.961908 N),
  // Düsseldorf 05111000 (6.780068 E, 51.224220 N).
  assertPoint(seatAnchor(atlas, "svwl").point, -1.62111348, -0.661908);
  assertPoint(seatAnchor(atlas, "rsgv").point, -2.15455716, 0.07578);
});

test("Hannover, Braunschweig und Magdeburg zählen bei der NORD/LB gleich", () => {
  const anchor = seatAnchor(atlas, "nordlb");
  assert.ok(anchor.kind === "place");
  assert.equal(anchor.places, 3);
  // VG250-Mittelpunkt: 10.630445 E, 52.254429666… N.
  assertPoint(anchor.point, 0.27118035, -0.954429666666667);
});

function seatedBank(value: string, towns: [id: string, land: string][]) {
  const lands = [...new Set(towns.map(([, land]) => land))];
  return loadAtlas({
    ...example,
    institutions: [
      ...example.institutions.map((i) =>
        i.id === "Bank A" ? { ...i, seats: { value, evidence } } : i,
      ),
      ...lands.map((id) => ({ ...example.institutions[0], id })),
    ],
    places: towns.map(([id, land]) => ({ id, land, evidence })),
  });
}

test("Mehrere Bezeichnungen derselben amtlichen Gemeinde zählen einmal", () => {
  const fixture = seatedBank("Münster, Hamburg und Hamburg-Harburg", [
    ["Münster", "nw"],
    ["Hamburg", "hh"],
    ["Hamburg-Harburg", "hh"],
  ]);
  const anchor = seatAnchor(fixture, "Bank A");
  assert.ok(anchor.kind === "place");
  assert.equal(anchor.places, 2);
  // VG250-Mittelpunkt von Münster und Hamburg: 8.811887 E, 52.756293 N.
  assertPoint(anchor.point, -0.87451119, -1.456293);
});

test("Bei einem fehlenden Punkt gilt die vollständige Landesrichtung", () => {
  const fixture = seatedBank("Münster und Augsburg", [
    ["Münster", "nw"],
    ["Augsburg", "by"],
  ]);
  assert.deepEqual(seatAnchor(fixture, "Bank A"), {
    kind: "fallback",
    point: direction(["nw", "by"]),
    missing: ["Augsburg"],
  });
});

test("Ein Land behält seine Landesrichtung und ohne Sitz entfällt der Anker", () => {
  assert.deepEqual(seatAnchor(atlas, "ni").point, direction(["ni"]));
  assert.equal(seatAnchor(atlas, "sicherungssystem").point, undefined);
});

test("Ein anderer Graph behält die bisherige Landesrichtung", () => {
  const net = graph(
    ["svwl", "rsgv", "fremd"],
    [
      ["svwl", "rsgv"],
      ["fremd", "rsgv"],
    ],
  );
  const actual = new Skies(net, letters(net).measure).for({
    width: 1264,
    height: 585,
    narrow: false,
    foot: 0,
  });
  const previous = sky(net, 1.8, (id) => direction(atlas.landsOf(id)));
  assert.deepEqual(actual.origins, previous.positions);
});
