import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerRing } from "../src/owner-ring.ts";

const space = { width: 350, height: 174, fits: () => true };
const rows = (shares: number[]) =>
  shares.map((share, number) => ({ name: "Eigentümer " + number, share }));

test("Der belegte Alleineigentümer füllt den Ring und liegt oben", () => {
  const ring = ownerRing(rows([100]), { ...space, fits: () => false })!;
  assert.equal(ring.pieces.length, 1);
  assert.equal(ring.pieces[0].kind, "owner");
  assert.equal(ring.pieces[0].sweep, 360);
  assert.equal(ring.pieces[0].start + 180, -90);
});

test("Zwei Eigentümer behalten ihre Größenverhältnisse", () => {
  const ring = ownerRing(rows([70, 30]), space)!;
  assert.deepEqual(
    ring.pieces.map(({ share }) => share),
    [70, 30],
  );
  assert.deepEqual(
    ring.pieces.map(({ sweep }) => Math.round(sweep)),
    [252, 108],
  );
});

test("Sieben und vierundfünfzig Eigentümer behalten alle Anteile", () => {
  for (const shares of [
    [50, 30.07, 3.5, 4.11, 4.11, 4.11, 4.11],
    [24, ...Array.from({ length: 53 }, () => 1)],
  ]) {
    const ring = ownerRing(rows(shares), space, shares.length === 7)!;
    assert.ok(ring);
    assert.ok(
      Math.abs(ring.pieces.reduce((sum, p) => sum + p.sweep, 0) - 360) < 1e-8,
    );
    const others = ring.pieces.find(({ kind }) => kind === "other");
    assert.ok(others && others.kind === "other");
    if (shares.length === 54) {
      assert.equal(others.count, 53);
      assert.equal(others.share, 53);
    }
    for (const [i, a] of ring.pieces.entries()) {
      for (const b of ring.pieces.slice(i + 1)) {
        const overlap =
          a.x < b.x + ring.labelWidth &&
          b.x < a.x + ring.labelWidth &&
          a.y < b.y + ring.labelHeight &&
          b.y < a.y + ring.labelHeight;
        assert.equal(overlap, false);
      }
    }
  }
});

test("Ein zu langer Name und unter zwei Prozent gehen zu Sonstige", () => {
  const ring = ownerRing(rows([60, 38.5, 1.5]), {
    ...space,
    fits: (name) => name !== "Eigentümer 1",
  })!;
  const others = ring.pieces.find(({ kind }) => kind === "other")!;
  assert.equal(others.kind, "other");
  assert.equal(others.share, 40);
  assert.equal(others.count, 2);
});

test("Ein schon in einem Anteil enthaltener unbekannter Rest wird genau einmal angezeigt", () => {
  const ring = ownerRing(
    [
      { name: "Bank A", share: 70, unknown: 20 },
      { name: "Bank B", share: 20 },
    ],
    space,
  )!;
  assert.deepEqual(
    ring.pieces.map(({ kind, share }) => [kind, share]),
    [
      ["owner", 50],
      ["unknown", 30],
      ["owner", 20],
    ],
  );
});

test("Offene Zahlen und überlappende Angaben bleiben in der Liste", () => {
  assert.equal(ownerRing([{ name: "Offen", share: null }], space), undefined);
  assert.equal(ownerRing(rows([65, 36]), space), undefined);
});
