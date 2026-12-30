// Read-only stock: node docs/research/190-lbbw-attributed-probe.mjs <immutable ec99 checkout> <unchanged d808ffe checkout> <combined parent 2acf082 checkout>
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { capitalShares, add } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
const [stock, baseline, parent] = process.argv.slice(2).map((p) => resolve(p));
const git = (repo, ...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();
const ref = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
  expected = "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
const status = git(stock, "status", "--short");
if (
  git(stock, "rev-parse", "HEAD") !== ref ||
  git(stock, "status", "--short", "--untracked-files=no")
)
  throw Error("Source changed");
const serialize = (v) =>
  JSON.stringify(v, (_key, v) => (typeof v === "bigint" ? `${v}n` : v));
const hash = (v) => createHash("sha256").update(serialize(v)).digest("hex");
const assert = (condition, message) => {
  if (!condition) throw Error(message);
};
const prior = (name) =>
  JSON.parse(
    readFileSync(new URL(name + "-results.json", import.meta.url), "utf8"),
  );
const oldInfluence = prior("190-association-complex-influence");
const nextInfluence = JSON.parse(
  execFileSync(
    process.execPath,
    [
      fileURLToPath(
        new URL("190-association-complex-influence-probe.mjs", import.meta.url),
      ),
      stock,
      baseline,
      parent,
    ],
    { encoding: "utf8", maxBuffer: 10_000_000 },
  ),
);
assert(
  serialize(oldInfluence) === serialize(nextInfluence),
  "Prior complete immutable proof changed without policy activation",
);
const { atlas } = await import(
  pathToFileURL(resolve(stock, "src/model.ts")).href
);
assert(hash(atlas.graph) === expected, "Actual graph changed");
const connections = [
  ...new Map(
    [
      ...atlas.graph.relationships.map((r) => atlas.relationship(r.id)),
      ...atlas.graph.institutions.flatMap((i) => [
        ...atlas.profile(i.id).stakes.rows,
        ...atlas.profile(i.id).pending,
      ]),
    ].map((r) => [r.id, r]),
  ).values(),
];
const byId = new Map(connections.map((r) => [r.id, r]));
const solvers = {};
for (const cycles of [false, true]) {
  const old = capitalShares(connections, atlas.profile, [], new Set(), {
    partition: partitionEndpoint,
    cycles,
  });
  const next = capitalShares(connections, atlas.profile, [], new Set(), {
    partition: partitionEndpoint,
    cycles,
    nonDivisibleAttributed: ["svbw-lbbw"],
  });
  solvers[String(cycles)] = {
    old,
    next,
    oldView: netViews(old.core),
    nextView: netViews(next.core),
  };
}
const groups = prior("190-association-group");
const cohorts = groups.cohorts.map((c) => ({
  name: c.name,
  cycles:
    (c.name.includes("cyclic assets") && !c.name.includes("acyclic")) ||
    c.name === "complex actual assets",
  mode: c.name.includes("influence") ? "influenceNet" : "assetsNet",
  ids: [
    ...c.equal.map((x) => x.id),
    ...c.changed.filter((x) => x.next).map((x) => x.id),
  ],
}));
cohorts
  .find((c) => c.mode === "influenceNet")
  .ids.push(
    ...oldInfluence.expandedInfluence.filter((x) => x.next).map((x) => x.id),
  );
const verified = [];
for (const c of cohorts) {
  const solver = solvers[String(c.cycles)],
    ids = [...new Set(c.ids)];
  const nets = [];
  for (const id of ids) {
    const old = solver.oldView[c.mode](id),
      next = solver.nextView[c.mode](id);
    assert(
      serialize(old) === serialize(next),
      `Previously accepted exact net changed under expressly activated policy: ${c.name} ${id}`,
    );
    nets.push({ id, hash: hash(next) });
  }
  verified.push({ name: c.name, nets });
}
const ratio = (r) => `${r.numerator}/${r.denominator}`;
const band = (s) =>
  !s
    ? undefined
    : s.state !== "berechnet"
      ? s.state
      : [ratio(s.value), ratio(s.min), ratio(s.max)];
const summary = (net, id) => ({
  hash: hash(net),
  unknownOwners: band(net.unknownOwners),
  nonDivisibleAttributed: net.nonDivisibleAttributed?.map((r) => ({
    id: r.id,
    source: r.source,
    target: r.target,
    aggregate: band(r.aggregate),
    capitalCents: String(r.capitalCents),
    economicOwn: band(r.economicOwn),
    possibleOverlap: r.possibleOverlap,
  })),
  ownerRows: net.stakes
    .filter((s) => s.target === id)
    .map((s) => ({
      source: s.source,
      known: band(s.known),
      total: band(s.total),
      attributed: s.attributed,
      steps: s.steps.map((s) => s.id),
    })),
  holdings: net.stakes.filter((s) => s.source === id).length,
});
const source = (id) => {
  const r = byId.get(id);
  assert(r, `Missing legal row ${id}`);
  return {
    id,
    source: r.source,
    target: r.target,
    capital: r.capital
      ? { value: String(r.capital.value), evidence: r.capital.evidence }
      : undefined,
    combined: r.combined,
    roles: r.roles,
    note: r.note,
    open: r.open,
    cents: r.cents === null ? null : String(r.cents),
  };
};
const legalRows = atlas.profile("lbbw").stakes.rows.map((r) => source(r.id));
const base = atlas.profile("lbbw").structure.base;
assert(
  base === 348391286765n && byId.get("svbw-lbbw").cents === 141217335177n,
  "Original legal amount changed",
);
const actual = [];
const pairs = [];
const stepIds = new Set(legalRows.map((r) => r.id));
for (const cycles of [false, true]) {
  const s = solvers[String(cycles)],
    net = s.nextView.assetsNet("lbbw"),
    svbw = s.nextView.assetsNet("svbw");
  const direct = s.next.capitalShare("svbw", "lbbw"),
    oldDirect = s.old.capitalShare("svbw", "lbbw");
  assert(
    serialize(direct) === serialize(oldDirect) &&
      serialize(direct) === serialize(atlas.capitalShare("svbw", "lbbw")),
    "Direct legal calculation changed",
  );
  assert(
    direct.attributed &&
      direct.direct.state === "offen" &&
      ratio(direct.total.value) === "141217335177/348391286765",
    "Incorrect direct amount",
  );
  const block = net.nonDivisibleAttributed?.[0];
  assert(
    net.nonDivisibleAttributed?.length === 1 &&
      serialize(net.nonDivisibleAttributed) ===
        serialize(svbw.nonDivisibleAttributed),
    "Non-divisible aggregate missing/direction mismatch",
  );
  assert(
    block.id === "svbw-lbbw" &&
      block.source === "svbw" &&
      block.target === "lbbw" &&
      ratio(block.aggregate.value) === "141217335177/348391286765" &&
      block.aggregate.exact &&
      block.capitalCents === 141217335177n &&
      block.economicOwn.state === "offen" &&
      block.possibleOverlap,
    "False economic allocation",
  );
  for (const n of [net, svbw]) {
    assert(
      !n.stakes.some((r) => r.steps.some((s) => s.id === "svbw-lbbw")) &&
        !n.supported.some((r) => r.id === "svbw-lbbw"),
      "Attributed ID was emitted as a counted economic/duplicate support line",
    );
    for (const r of n.stakes)
      for (const step of r.steps) {
        const rel = byId.get(step.id);
        assert(
          rel && rel.source === step.from && rel.target === step.to,
          `Unproved edge ${step.id}`,
        );
        stepIds.add(step.id);
      }
  }
  const owners = net.stakes.filter((r) => r.target === "lbbw");
  assert(
    owners.length === 3 &&
      owners.every((r) => !r.attributed && r.known.state === "berechnet"),
    "Unexpected economic owner rows",
  );
  const known = Object.fromEntries(
    ["value", "min", "max"].map((key) => [
      key,
      ratio(add(owners.map((r) => r.known[key]))),
    ]),
  );
  assert(
    Object.values(known).every((q) => q === "207173951588/348391286765"),
    "Known economic sum incorrect",
  );
  // This is a reconciliation of the original legal capital amounts, not an
  // assertion that the block belongs to SVBW or that economic ownership is complete.
  assert(
    ratio(
      add([
        owners[0].known.value,
        owners[1].known.value,
        owners[2].known.value,
        block.aggregate.value,
      ]),
    ) === "1/1",
    "Legal amount reconciliation changed",
  );
  for (const row of owners) {
    const reverse = s.nextView
      .assetsNet(row.source)
      .stakes.find((r) => r.source === row.source && r.target === "lbbw");
    assert(reverse, `Missing legal direction ${row.source}`);
    for (const step of reverse.steps) stepIds.add(step.id);
    if (row.source !== "bw")
      assert(
        serialize(row.known) === serialize(reverse.known) &&
          serialize(row.steps) === serialize(reverse.steps),
        `Unexpected directional difference ${row.source}`,
      );
    else
      assert(
        ratio(reverse.known.value) === "93632359177/348391286765" &&
          reverse.total.state === "offen" &&
          row.total.state === "offen",
        "BW partial company semantics changed",
      );
    pairs.push({
      cycles,
      source: row.source,
      up: band(row.known),
      upTotal: band(row.total),
      down: band(reverse.known),
      downTotal: band(reverse.total),
      upSteps: row.steps.map((s) => s.id),
      downSteps: reverse.steps.map((s) => s.id),
    });
  }
  const rejected = [];
  for (const id of ["lbbw", "svbw"]) {
    try {
      s.nextView.influenceNet(id);
      throw Error(`Unproved influence ${id} became accepted`);
    } catch (e) {
      if (!String(e.message).startsWith("#190:")) throw e;
      rejected.push({ id, unsupported: e.message });
    }
  }
  actual.push({
    cycles,
    direct: {
      total: band(direct.total),
      direct: band(direct.direct),
      known: band(direct.known),
      attributed: direct.attributed,
      steps: direct.paths.flatMap((p) => p.steps.map((s) => s.id)),
    },
    knownEconomic: known,
    legalAddsToWhole: true,
    economicComplete: false,
    previousPublished: summary(atlas.assetsNet("lbbw"), "lbbw"),
    lbbw: summary(net, "lbbw"),
    svbw: summary(svbw, "svbw"),
    influence: rejected,
  });
}
const sources = [...stepIds].map((id) => {
  const r = byId.get(id);
  assert(r, `Missing provenance ${id}`);
  return {
    id,
    proof: [
      r.capital,
      r.quote,
      r.associationShare,
      r.roles?.find((x) => ["Trägerschaft", "Treuhand"].includes(x.value)),
    ]
      .filter(Boolean)
      .flatMap((f) => f.evidence ?? [])
      .map((e) => [e.source, e.location]),
  };
});
assert(
  hash(atlas.graph) === expected &&
    git(stock, "status", "--short") === status &&
    git(stock, "rev-parse", "HEAD") === ref,
  "Source changed",
);
console.log(
  JSON.stringify(
    {
      defaultProof: oldInfluence.defaultProof,
      stock: oldInfluence.stock,
      unchangedPriorCompleteProbeHash: hash(oldInfluence),
      verifiedPreviousPolicyEnabled: verified,
      legalBaseCents: String(base),
      legalRows,
      actual,
      pairs,
      sources,
    },
    null,
    2,
  ),
);
