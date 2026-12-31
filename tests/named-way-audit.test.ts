import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { namedWayTitles } from "./named-way-risks.ts";
import { namedAuditErrors } from "./named-way-audit.ts";
import type { RepresentativeManifest } from "./representative-manifest.ts";

test("Alle 26 benannten alten Wegfehler bleiben in der versiegelten Auswahl auffindbar", () => {
  const manifest: RepresentativeManifest = JSON.parse(
    readFileSync("docs/research/qa-216/representative-ec99.json", "utf8"),
  );
  const known = new Set(
    manifest.routes.map(
      (r) => `Weg: ${r.view}/${r.focus}/${r.source}/${r.target}`,
    ),
  );
  for (const [engine, count] of [
    ["Desktop", 5],
    ["Mobil", 10],
    ["iPhone", 11],
  ] as const) {
    const titles = namedWayTitles(engine);
    assert.equal(titles.length, count);
    assert.equal(new Set(titles).size, count);
    for (const title of titles) {
      if (title.startsWith("Physische OEV-Öffnung: ")) {
        assert.equal(engine, "Desktop");
        const [from, to] = title
          .slice("Physische OEV-Öffnung: ".length)
          .split(" → ");
        assert.ok(known.has(`Weg: assets/${from}/${from}/${to}`), title);
      } else assert.ok(known.has(title), title);
    }
  }
  assert.deepEqual(namedWayTitles("unknown"), []);
});

test("Benannte Wegprüfung hält fehlende Einzelheiten, Identität und veränderte Wiederöffnung rot", () => {
  const identity = {
    focus: "a",
    destination: "b",
    members: ["a", "b"],
    lines: ["step"],
  };
  const geometry = {
    focus: "a",
    destination: "b",
    zoom: 1,
    middle: { x: 0, y: 0 },
    box: { left: 0, top: 0, right: 10, bottom: 10 },
    points: [],
    lineIds: ["step"],
  };
  const observation = { pose: "opening", members: [], lines: [] };
  const before = {
    geometry,
    camera: { x: 1, y: 2, k: 3 },
    compact: false,
    opening: {
      observation,
      expected: {
        members: [
          { id: "a", name: "A" },
          { id: "b", name: "B" },
        ],
        lines: [{ id: "step", quote: undefined }],
      },
      errors: [],
      shortages: [],
    },
  };
  const near = {
    geometry,
    opening: [],
    pendingMembers: [],
    pendingLines: [],
    observations: [],
    poses: [],
  };
  assert.deepEqual(namedAuditErrors(identity, before, near, before), []);
  assert.ok(
    namedAuditErrors(
      { ...identity, destination: "c" },
      before,
      near,
      before,
    ).includes("named route identity"),
  );
  assert.ok(
    namedAuditErrors(
      identity,
      before,
      { ...near, pendingMembers: ["b"], pendingLines: ["step"] },
      before,
    ).includes("named near station:b"),
  );
  assert.ok(
    namedAuditErrors(
      identity,
      before,
      { ...near, pendingMembers: ["b"], pendingLines: ["step"] },
      before,
    ).includes("named near line:step"),
  );
  assert.ok(
    namedAuditErrors(
      identity,
      before,
      { ...near, geometry: { ...geometry, zoom: 2 } },
      before,
    ).includes("named route rearranged near"),
  );
  assert.ok(
    namedAuditErrors(identity, before, near, {
      ...before,
      camera: { ...before.camera, x: 2 },
    }).includes("named reopening camera"),
  );
  assert.ok(
    namedAuditErrors(identity, before, near, {
      ...before,
      compact: true,
    }).includes("named reopening geometry"),
  );
  assert.ok(
    namedAuditErrors(identity, before, near, {
      ...before,
      opening: {
        ...before.opening,
        observation: { ...observation, pose: "changed" },
      },
    }).includes("named reopening picture"),
  );
  assert.deepEqual(namedAuditErrors(identity, before, undefined, undefined), [
    "named near observation absent",
    "named reopen observation absent",
  ]);
});
