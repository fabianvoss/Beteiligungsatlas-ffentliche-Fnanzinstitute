// Wie das Vergleichswerkzeug (#165) zwei Mitschriften gegeneinander hält, ohne
// Browser. Den Aufruf beschreibt docs/kartenvergleich.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { difference, type Entry } from "./same-picture/difference.ts";
import { apartFromNames, changesOf } from "./same-picture/names.ts";

const picture = (...items: Entry["items"]): Entry => ({ kind: "Bild", items });
const name = (text: string, x: number, y: number) => ({
  op: "fillText",
  layer: "oben",
  text,
  x,
  y,
});
/** Einer steht links, einer rechts. */
const who = ({ x }: { x?: unknown }) => ((x as number) < 50 ? "LBBW" : "DEKA");

test("gleiche Mitschriften ergeben nichts, auch mit Rechenresten", () => {
  const base = [picture(name("LBBW", 10, 20), name("DEKA", 90, 20))];
  assert.equal(difference(base, structuredClone(base), who), undefined);
  const rest = [picture(name("LBBW", 10.0004, 20), name("DEKA", 90, 20))];
  assert.equal(difference(base, rest, who), undefined);
});

test("nennt Bild, Befehl, Unterschied und betroffene Institution", () => {
  const still = picture(name("LBBW", 10, 20));
  const found = difference(
    [still, picture(name("LBBW", 10, 20), name("DEKA", 90, 20))],
    [still, picture(name("LBBW", 10, 20), name("DEKA", 90, 22))],
    who,
  );
  assert.deepEqual(found, {
    entry: "Bild 2",
    first: ["2. fillText „DEKA“ (oben), bei DEKA: y 20 → 22"],
  });
});

test("die Reihenfolge zählt, und gezeigt werden höchstens drei", () => {
  const all = [10, 20, 60, 70].map((x) => name("N" + x, x, 5));
  const found = difference(
    [picture(...all)],
    [picture(...all.toReversed())],
    who,
  );
  assert.equal(found?.first.length, 3);
  assert.match(found!.first[0], /^1\. .*bei LBBW: text N10 → N70, x 10 → 70$/);
});

test("Fehlendes und Zusätzliches werden gemeldet", () => {
  const [one, two] = [name("LBBW", 10, 20), name("DEKA", 90, 20)];
  const missing = difference([picture(one, two)], [picture(one)], who);
  assert.deepEqual(missing?.first, [
    "2. fillText „DEKA“ (oben), bei DEKA: fehlt",
  ]);
  const extra = difference([picture(one)], [picture(one), picture(one)], who);
  assert.deepEqual(extra, { entry: "Bild 2", first: ["kommt hinzu"] });
});

test("eine verschobene Strecke wird mit ihrer Stelle genannt", () => {
  const lines = (y: number): Entry =>
    picture({
      op: "stroke",
      layer: "unten",
      path: { ops: "MLML", at: [0, 0, 9, 9, 70, 5, 80, y] },
    });
  assert.deepEqual(difference([lines(5)], [lines(7)], who)?.first, [
    "1. stroke (unten), bei DEKA: Punkt 4 (80, 5) → (80, 7)",
  ]);
});

test("eine andere rechteckige Aussparung wird beim Beschneiden genannt", () => {
  const clip = (width: number): Entry =>
    picture({
      op: "clip",
      layer: "oben",
      rule: "evenodd",
      path: { ops: "BB", at: [0, 0, 100, 100, 60, 10, width, 1] },
    });
  assert.deepEqual(difference([clip(4)], [clip(5)], who)?.first, [
    "1. clip (oben), bei DEKA: Punkt 2 (60, 10, 4, 1) → (60, 10, 5, 1)",
  ]);
});

test("nennt die Art, wenn andere Meldungen kommen", () => {
  const found = difference(
    [{ kind: "Auswahl", items: [{ id: "lbbw" }] }],
    [picture(name("LBBW", 10, 20))],
    who,
  );
  assert.deepEqual(found, {
    entry: "Auswahl 1",
    first: ["stattdessen: Bild"],
  });
});

/* Dürfen sich nur Namen ändern (#172) */

const line = (y: number, arrow: number[] = []) => ({
  op: "stroke",
  layer: "unten",
  path: {
    ops: "ML" + (arrow.length ? "MLL" : ""),
    at: [0, 0, 80, y, ...arrow],
  },
});

test("ohne Namen bleiben Linien, aber nicht ihre Pfeilspitzen", () => {
  const kept = (...items: Entry["items"]) =>
    apartFromNames([picture(...items)]);
  const base = kept(line(5, [1, 1, 2, 2, 3, 3]), name("LBBW", 10, 20));
  const same = kept(line(5, [4, 4, 5, 5, 6, 6]), name("LBBW", 10, 50));
  assert.equal(difference(base, same, who), undefined);
  assert.ok(difference(base, kept(line(6)), who));
});

test("ein Name, der länger einblendet, ist keine andere Bewegung", () => {
  const still = picture(line(5));
  const once = apartFromNames([still]);
  assert.equal(
    difference(once, apartFromNames([still, still]), who),
    undefined,
  );
  const moved = apartFromNames([still, picture(line(6)), still]);
  assert.ok(difference(once, moved, who));
});

test("nennt neue, versetzte und weggefallene Namen", () => {
  const as = "Knotenpunkt mit Zeichen";
  const was = new Map([
    ["bleibt", { side: 1, as }],
    ["wechselt", { side: 1, as }],
    ["geht", { side: 2, as }],
  ]);
  const is = new Map([
    ["bleibt", { side: 1, as }],
    ["wechselt", { side: 0, as }],
    ["kommt", { side: 2, as }],
  ]);
  const found = changesOf(was, is, (id) => id, "Zoom");
  assert.deepEqual(
    found.map(({ what, id }) => [what, id]),
    [
      ["versetzt", "wechselt"],
      ["neu", "kommt"],
      ["weg", "geht"],
    ],
  );
});
