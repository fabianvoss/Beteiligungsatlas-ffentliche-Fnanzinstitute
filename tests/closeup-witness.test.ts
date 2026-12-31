import { test } from "node:test";
import { strict as assert } from "node:assert";
import { closeupWitnesses, type CloseupWitness } from "./closeup-witness.ts";
const symbol = {
  stable: true,
  member: { id: "a", painted: true, hit: true, symbol: true },
} satisfies CloseupWitness;
const name = {
  stable: true,
  member: {
    id: "a",
    painted: true,
    hit: true,
    symbol: false,
    name: ["Langer", "Name"],
  },
} satisfies CloseupWitness;
test("closeup: separate actual witnesses of exact name and symbol", () => {
  assert.equal(closeupWitnesses("a", "Langer Name", [symbol, name]), true);
});
test("closeup: neither a partial name nor another institution is a witness", () => {
  assert.equal(
    closeupWitnesses("a", "Langer Name", [
      symbol,
      { ...name, member: { ...name.member, name: ["Langer"] } },
    ]),
    false,
  );
  assert.equal(
    closeupWitnesses("a", "Langer Name", [
      symbol,
      { ...name, member: { ...name.member, id: "b" } },
    ]),
    false,
  );
});
test("closeup: missing, occluded or moving evidence cannot qualify", () => {
  assert.equal(closeupWitnesses("a", "Langer Name", [name]), false);
  assert.equal(
    closeupWitnesses("a", "Langer Name", [
      symbol,
      { ...name, member: { ...name.member, painted: false } },
    ]),
    false,
  );
  assert.equal(
    closeupWitnesses("a", "Langer Name", [
      symbol,
      { ...name, member: { ...name.member, hit: false } },
    ]),
    false,
  );
  assert.equal(
    closeupWitnesses("a", "Langer Name", [symbol, { ...name, stable: false }]),
    false,
  );
});
