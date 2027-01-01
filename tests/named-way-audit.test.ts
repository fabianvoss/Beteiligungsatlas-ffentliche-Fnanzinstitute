import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { namedWayTitles } from "./named-way-risks.ts";
import {
  deferredEndpointControl,
  deferredWayMember,
  namedAuditErrors,
  type auditNamedWay,
} from "./named-way-audit.ts";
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

test("Nur tatsächlich gemalte, durch Endpunkte blockierte Steuerung darf nach Einzel-Nahbeleg fehlen", () => {
  const openingLine = {
    id: "step",
    painted: true,
    hit: false,
    hitBlockers: ["station:a", "station:b"],
  };
  const make = () => ({
    before: {
      opening: {
        expected: { lines: [{ id: "step", quote: "45,00 %" }] },
        observation: { lines: [structuredClone(openingLine)] },
        shortages: [
          {
            id: "step",
            slots: [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7].map(
              (t) => ({ t, by: ["station:a"] }),
            ),
          },
        ],
      },
    },
    errors: [] as string[],
    near: {
      observations: [
        {
          pose: "near-3",
          lines: [{ id: "step", painted: true, hit: true, quote: "45,00 %" }],
        },
      ],
    },
    reopened: {},
  });
  const allowed = (a: ReturnType<typeof make>) =>
    deferredEndpointControl(
      a as unknown as Awaited<ReturnType<typeof auditNamedWay>>,
      "step",
      ["a", "b"],
    );
  assert.ok(allowed(make()));
  const defects: Array<(a: ReturnType<typeof make>) => void> = [
    (a) => {
      a.errors.push("foreign station");
    },
    (a) => {
      a.before.opening.observation.lines[0].painted = false;
    },
    (a) => {
      a.before.opening.observation.lines[0].hit = true;
    },
    (a) => {
      a.before.opening.observation.lines[0].hitBlockers = [];
    },
    (a) => {
      a.before.opening.observation.lines[0].hitBlockers.push("no target");
    },
    (a) => {
      a.before.opening.observation.lines[0].hitBlockers.push("station:c");
    },
    (a) => {
      a.before.opening.shortages[0].slots.pop();
    },
    (a) => {
      a.before.opening.shortages[0].slots[0].by = [];
    },
    (a) => {
      a.before.opening.shortages[0].slots[0].by = ["station:c"];
    },
    (a) => {
      a.near.observations[0].lines[0].quote = "100,00 %";
    },
    (a) => {
      a.near.observations[0].lines[0].hit = false;
    },
    (a) => {
      a.near.observations[0].lines[0].painted = false;
    },
    (a) => {
      a.near.observations[0].lines[0].id = "other";
    },
    (a) => {
      a.near.observations[0].pose = "opening";
    },
  ];
  for (const defect of defects) {
    const a = make();
    defect(a);
    assert.ok(!allowed(a), defect.toString());
  }
});

test("Eine fehlende Wegstation darf nur nach gemessenem Platzmangel und vollständigem Nahbeleg qualifizieren", () => {
  const make = () => ({
    before: {
      opening: {
        expected: { members: [{ id: "station", name: "Station" }] },
        observation: {
          members: [{ id: "station", painted: true, hit: true, symbol: false }],
        },
      },
    },
    near: {
      observations: [
        {
          pose: "near-1",
          members: [
            {
              id: "station",
              painted: true,
              hit: true,
              symbol: true,
              name: ["Station"],
            },
          ],
        },
      ],
    },
    reopened: {},
    errors: [] as string[],
  });
  const symbolSlots = [{ side: -1, by: ["symbol:another"] }];
  const nameSlots = Array.from({ length: 8 }, (_, side) => ({
    side,
    by: ["line:step"],
  }));
  const proof = (
    a: ReturnType<typeof make>,
    kind: "symbol" | "name",
    slots: typeof nameSlots,
  ) =>
    deferredWayMember(
      a as unknown as Awaited<ReturnType<typeof auditNamedWay>>,
      "station",
      kind,
      slots,
    );
  assert.ok(proof(make(), "symbol", symbolSlots));
  assert.ok(proof(make(), "name", nameSlots));
  assert.ok(!proof(make(), "name", nameSlots.slice(1)));
  assert.ok(
    !proof(
      make(),
      "name",
      nameSlots.map((s, i) => (i ? s : { ...s, by: [] })),
    ),
  );
  assert.ok(!proof(make(), "symbol", [{ side: -1, by: [] }]));
  const bad = make();
  bad.errors.push("changed reopening");
  assert.ok(!proof(bad, "symbol", symbolSlots));
  const noName = make();
  noName.near.observations[0].members[0].name = ["Wrong"];
  assert.ok(!proof(noName, "name", nameSlots));
  const openingOnly = make();
  openingOnly.near.observations[0].pose = "opening";
  assert.ok(!proof(openingOnly, "name", nameSlots));
  const noHit = make();
  noHit.before.opening.observation.members[0].hit = false;
  assert.ok(!proof(noHit, "symbol", symbolSlots));
});
