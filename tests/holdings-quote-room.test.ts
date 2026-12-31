import { test } from "node:test";
import assert from "node:assert/strict";
import { exactQuoteShortage } from "./holdings-quote-room.ts";
test("Nur belegte Sperre aller sechzehn Plätze und echte individuelle Nähe", () => {
  const line = { id: "ab", quote: "6,10 %", style: "recorded" };
  const room = {
    id: "ab",
    member: "b",
    value: "6,10 %",
    block: { lines: ["Bank", "B"] },
    slots: Array.from({ length: 16 }, (_, index) => ({
      index,
      outside: false,
      blockers: ["a"],
    })),
  };
  const witness = { id: "ab", quote: "6,10 %", painted: true, hit: true };
  const member = {
    id: "b",
    name: ["Bank", "B"],
    painted: true,
    symbol: true,
    hit: true,
  };
  assert.equal(exactQuoteShortage(line, room, witness, member), true);
  assert.equal(
    !!exactQuoteShortage(
      line,
      {
        ...room,
        slots: room.slots.map((s) =>
          s.index === 1 ? { ...s, blockers: [] } : s,
        ),
      },
      witness,
      member,
    ),
    false,
  );
  assert.equal(
    !!exactQuoteShortage(
      line,
      { ...room, slots: room.slots.slice(0, 15) },
      witness,
      member,
    ),
    false,
  );
  assert.equal(
    !!exactQuoteShortage(line, room, { ...witness, hit: false }, member),
    false,
  );
  assert.equal(
    !!exactQuoteShortage(line, room, { ...witness, id: "aa" }, member),
    false,
  );
  assert.equal(
    !!exactQuoteShortage({ ...line, style: "unproven" }, room, witness, member),
    false,
  );
  assert.equal(
    !!exactQuoteShortage(line, room, witness, { ...member, name: ["Bank"] }),
    false,
  );
  assert.equal(
    !!exactQuoteShortage(line, room, witness, { ...member, symbol: false }),
    false,
  );
  assert.equal(
    exactQuoteShortage(line, room, { ...witness, quote: "9,00 %" }, member),
    false,
  );
  assert.equal(exactQuoteShortage(line, room, undefined, member), false);
});
