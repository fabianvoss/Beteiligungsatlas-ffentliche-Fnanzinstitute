// Die Rechnung merkt sich Zwischenergebnisse (#204). Hier steht, dass keines davon
// über seinen Bestand, seine Beziehungsarten oder seinen Regionalverband hinaus gilt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import type { NetView } from "../src/views.ts";
import { evidence, snapshotOf } from "./example.ts";

const full = "vollständig";
/** The owners of an institution in basis points. */
const owners = ({ stakes }: NetView, id: string) =>
  Object.fromEntries(
    stakes.filter((s) => s.target === id).map((s) => [s.source, s.total.bp]),
  );

test("Zwei Bestände mit denselben Institutionen rechnen jeder mit eigenen Anteilen", () => {
  // The same institutions and relationships, only that the majority changes sides.
  const stand = (land: number) =>
    loadAtlas(
      snapshotOf(
        [
          ["Land", "Holding", `${land}/100`],
          ["Kreis", "Holding", `${100 - land}/100`],
          ["Holding", "Bank", "50/100"],
          ["Y", "Bank", "50/100"],
        ],
        { structure: { Holding: full, Bank: full } },
      ),
    );
  const before = stand(60);
  const after = stand(30);
  // Asked in turns, so that whatever outlives its snapshot shows up in the other.
  for (let round = 0; round < 2; round++) {
    assert.deepEqual(owners(before.influenceNet("Bank"), "Bank"), {
      Land: 5000,
      Y: 5000,
    });
    assert.deepEqual(owners(after.influenceNet("Bank"), "Bank"), {
      Kreis: 5000,
      Y: 5000,
    });
    assert.deepEqual(owners(before.assetsNet("Bank"), "Bank"), {
      Land: 3000,
      Kreis: 2000,
      Y: 5000,
    });
    assert.deepEqual(owners(after.assetsNet("Bank"), "Bank"), {
      Land: 1500,
      Kreis: 3500,
      Y: 5000,
    });
    assert.equal(before.capitalShare("Land", "Bank").total.bp, 3000);
    assert.equal(after.capitalShare("Land", "Bank").total.bp, 1500);
  }
});

test("Ein Kreis im einen Bestand ist keiner im anderen", () => {
  const stand = (last: string) =>
    loadAtlas(
      snapshotOf(
        [
          ["Land", "Bank", "50/100"],
          ["Verein", "Bank", "50/100"],
          [last, "Verein", "50/100"],
          ["Stadt", "Verein", "50/100"],
        ],
        { structure: { Bank: full, Verein: full } },
      ),
    );
  const circle = stand("Bank");
  const chain = stand("Kreis");
  for (let round = 0; round < 2; round++) {
    // The Bank holds a quarter of itself: 50 % ÷ 75 %.
    assert.equal(circle.capitalShare("Land", "Bank").total.bp, 6667);
    assert.equal(chain.capitalShare("Land", "Bank").total.bp, 5000);
  }
});

test("Ausgeblendete Beziehungsarten gelten nur für die eine Abfrage", () => {
  const trust = (source: string, target: string) => ({
    id: source + "-" + target,
    source,
    target,
    role: { value: "Treuhand", evidence },
  });
  const net = loadAtlas(
    snapshotOf(
      [
        ["Treuhaender", "Bank", "60/100"],
        ["Land", "Bank", "40/100"],
        ["Bank", "Tochter", "100/100"],
      ],
      {
        relationships: [trust("Geber", "Treuhaender")],
        structure: { Bank: full, Tochter: full },
      },
    ),
  );
  for (let round = 0; round < 2; round++)
    for (const view of [net.influenceNet, net.assetsNet]) {
      assert.deepEqual(owners(view("Bank"), "Bank"), {
        Geber: 6000,
        Land: 4000,
      });
      assert.deepEqual(owners(view("Bank", ["Treuhand"]), "Bank"), {
        Treuhaender: 6000,
        Land: 4000,
      });
      // Without shares nobody owns anything.
      assert.deepEqual(
        owners(view("Bank", ["Kapitalbeteiligung"]), "Bank"),
        {},
      );
    }
  assert.deepEqual(owners(net.influenceNet("Tochter"), "Tochter"), {
    Geber: 10000,
  });
  assert.deepEqual(
    owners(net.influenceNet("Tochter", ["Treuhand"]), "Tochter"),
    { Treuhaender: 10000 },
  );
});

test("Was am Regionalverband selbst zählt, gilt hinter ihm nicht, wer auch zuerst gefragt wird", () => {
  const stand = () =>
    loadAtlas(
      snapshotOf(
        [
          ["Kreis", "Sparkasse", "100/100"],
          ["Sparkasse", "Verband", "70/100"],
          ["Andere", "Verband", "30/100"],
          ["Verband", "Bank", "100/100"],
        ],
        {
          institution: {
            Sparkasse: { kind: "Bank" },
            Verband: { kind: "Verband" },
            Bank: { kind: "Bank" },
          },
          structure: { Sparkasse: full, Verband: full, Bank: full },
        },
      ),
    );
  const ids = ["Verband", "Sparkasse", "Kreis", "Bank"];
  for (const order of [ids, ids.toReversed()]) {
    const net = stand();
    const views = Object.fromEntries(
      order.map((id) => [id, net.influenceNet(id)]),
    );
    assert.deepEqual(owners(views.Bank, "Bank"), { Verband: 10000 });
    assert.deepEqual(owners(views.Verband, "Verband"), {
      Sparkasse: 7000,
      Andere: 3000,
    });
    // From below, the shares in the Verband itself count, but not what it holds.
    const held = (id: string) =>
      views[id].stakes
        .filter((s) => s.source === id)
        .map((s) => [s.target, s.total.bp]);
    assert.deepEqual(held("Sparkasse"), [["Verband", 7000]]);
    assert.deepEqual(held("Kreis"), [
      ["Sparkasse", 10000],
      ["Verband", 7000],
    ]);
  }
});
