import assert from "node:assert/strict";
import { test } from "node:test";
import { atlas } from "../src/model.ts";
import { netOf } from "../src/net-of.ts";
import { sheet } from "../src/sheet.ts";

test("Das Datenblatt führt beide Ansbacher Kapitalklassen mit ihren Fundstellen", () => {
  const view = sheet(atlas, "svb", "direct");
  const owner = view.owners.find(({ id }) => id === "sparkasse-ansbach");
  assert.ok(owner);
  assert.ok("relationship" in owner.opens);
  const relation = atlas.relationship(owner.opens.relationship);
  assert.equal(relation.classShares?.length, 2);
  const sources = view.sources.flatMap(({ items }) => items);
  for (const { share } of relation.classShares!) {
    for (const item of share.evidence) {
      assert.ok(sources.includes(item), item.location);
    }
  }
});

test("Das Blatt bewahrt die Netzeinträge und alten Belegfundstellen im ganzen Bestand", () => {
  const adjacency = new Map<string, Set<string>>();
  for (const { id, source, target } of atlas.graph.relationships) {
    for (const endpoint of new Set([source, target])) {
      const connected = adjacency.get(endpoint) ?? new Set<string>();
      connected.add(id);
      adjacency.set(endpoint, connected);
    }
  }
  for (const { id } of atlas.graph.institutions) {
    const profile = atlas.profile(id);
    const original = [
      ...profile.identity,
      ...profile.context,
      ...[
        profile.seats,
        profile.form,
        profile.function,
        profile.basis,
        profile.capital,
        profile.capitalBasis,
      ].flatMap((one) => one?.evidence ?? []),
      ...profile.structure.groups.flatMap(({ published, breakdown }) => [
        ...published.evidence,
        ...breakdown,
      ]),
      ...(profile.capitalClasses ?? []).flatMap(
        ({ capital }) => capital.evidence,
      ),
      ...(profile.association?.rows ?? []).flatMap(
        ({ associationShare }) => associationShare?.evidence ?? [],
      ),
    ];
    const direct = sheet(atlas, id, "direct");
    const directRows = [
      ...direct.owners,
      ...direct.members,
      ...direct.holdings,
    ];
    const opens = new Set([
      ...directRows.flatMap(({ opens }) =>
        "relationship" in opens ? [opens.relationship] : [],
      ),
      ...direct.additional.map(({ relationship }) => relationship),
    ]);
    for (const connection of adjacency.get(id) ?? [])
      assert.ok(opens.has(connection), connection);
    for (const pending of profile.pending)
      assert.ok(opens.has(pending.id), pending.id);
    const inventory = new Set(direct.sources.flatMap(({ items }) => items));
    for (const item of original)
      assert.ok(inventory.has(item), id + " · " + item.location);

    const rowValues = (rows: typeof direct.owners) =>
      rows
        .map(({ id, source, target, share }) => [id, source, target, share])
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    for (const sight of ["direct", "influence", "assets"] as const) {
      const selected = sight === "direct" ? direct : sheet(atlas, id, sight);
      const net = netOf(atlas, id, sight);
      assert.deepEqual(
        rowValues(selected.owners),
        rowValues(net.owners),
        id + " · " + sight,
      );
      assert.deepEqual(
        rowValues(selected.holdings),
        rowValues(net.holdings),
        id + " · " + sight,
      );
      assert.deepEqual(
        rowValues(selected.members),
        sight === "direct" ? rowValues(net.members) : [],
        id + " · " + sight,
      );
      for (const entry of [
        ...selected.owners,
        ...selected.holdings,
        ...selected.members,
      ]) {
        if ("relationship" in entry.opens) {
          const relationship = atlas.relationship(entry.opens.relationship);
          assert.equal(relationship.source, entry.source);
          assert.equal(relationship.target, entry.target);
        } else {
          assert.equal(entry.opens.stake.source, entry.source);
          assert.equal(entry.opens.stake.target, entry.target);
        }
      }
    }
  }
});

test("Gemeldete Quoten bleiben beschriftet und ergeben keinen Eigentümerring", () => {
  for (const [id, owner, marker] of [
    ["lbbw", "svbw", /zugerechnet/i],
    ["voeb-immobilienanalyse", "bayernlb", /mittelbar gemeldet/i],
    ["deka-erwerbsgesellschaft", "svb", /treuhänderisch gemeldet/i],
  ] as const) {
    const view = sheet(atlas, id, "direct");
    assert.match(view.owners.find(({ id }) => id === owner)!.figure, marker);
    assert.equal(view.ownerRing, undefined);
  }
});

test("Das Blatt zählt ein mehrfach zitiertes Dokument einmal", () => {
  const view = sheet(atlas, "svsaar", "direct");
  const sourceIds = new Set(
    view.sources.flatMap(({ items }) => items.map(({ source }) => source)),
  );
  assert.ok(sourceIds.has("svsaar-bericht-2025"));
  assert.ok(sourceIds.has("svsaar-mitglied-jahresbericht-2025"));
  assert.equal(view.sourceCount, 23);
});
