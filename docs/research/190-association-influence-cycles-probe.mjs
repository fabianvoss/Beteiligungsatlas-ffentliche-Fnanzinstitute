// Read-only stock: node docs/research/190-association-influence-cycles-probe.mjs <immutable ec99 checkout> <unchanged d808ffe checkout> <combined parent 2acf082 checkout>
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
const old = prior("190-lbbw-attributed");
const priorRun = JSON.parse(
  execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL("190-lbbw-attributed-probe.mjs", import.meta.url)),
      stock,
      baseline,
      parent,
    ],
    { encoding: "utf8", maxBuffer: 10_000_000 },
  ),
);
assert(
  serialize(old) === serialize(priorRun),
  "Prior complete immutable proof changed without the new influenceCycles flag",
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
  const s = capitalShares(connections, atlas.profile, [], new Set(), {
    partition: partitionEndpoint,
    cycles,
    influenceCycles: true,
    nonDivisibleAttributed: ["svbw-lbbw"],
  });
  solvers[String(cycles)] = { solver: s, view: netViews(s.core) };
}
const view = solvers.true.view,
  solver = solvers.true.solver;
const exactPrevious = [];
for (const cohort of old.verifiedPreviousPolicyEnabled) {
  const cycles =
    (cohort.name.includes("cyclic assets") &&
      !cohort.name.includes("acyclic")) ||
    cohort.name === "complex actual assets";
  const mode = cohort.name.includes("influence") ? "influenceNet" : "assetsNet";
  const current = solvers[String(cycles)].view;
  for (const n of cohort.nets) {
    const result = current[mode](n.id);
    assert(
      hash(result) === n.hash,
      `Previous accepted result changed in new staged mode ${cohort.name} ${n.id}`,
    );
  }
  exactPrevious.push({ name: cohort.name, count: cohort.nets.length });
}
for (const mode of [false, true]) {
  const v = solvers[String(mode)].view;
  const oldActual = old.actual.find((a) => a.cycles === mode);
  assert(
    hash(v.assetsNet("lbbw")) === oldActual.lbbw.hash &&
      hash(v.assetsNet("svbw")) === oldActual.svbw.hash,
    "Authorized LBBW asset policy changed",
  );
}
const ratio = (r) => `${r.numerator}/${r.denominator}`;
const band = (s) =>
  !s
    ? undefined
    : s.state !== "berechnet"
      ? s.state
      : [ratio(s.value), ratio(s.min), ratio(s.max)];
const stepIds = new Set();
const row = (s) => ({
  source: s.source,
  target: s.target,
  known: band(s.known),
  total: band(s.total),
  attributed: s.attributed,
  proven: s.proven,
  steps: s.steps.map((s) => s.id),
  reasons: s.reasons ? JSON.parse(serialize(s.reasons)) : undefined,
});
function summary(net, id) {
  for (const r of net.stakes)
    for (const step of r.steps) {
      const rel = byId.get(step.id);
      assert(
        rel && rel.source === step.from && rel.target === step.to,
        `Unproved influence step ${step.id}`,
      );
      stepIds.add(step.id);
    }
  const owners = net.stakes.filter((s) => s.target === id);
  const known = owners.filter((s) => s.known.state === "berechnet");
  return {
    netHash: hash(net),
    unknownOwners: band(net.unknownOwners),
    ownerSum: Object.fromEntries(
      ["value", "min", "max"].map((key) => [
        key,
        ratio(
          add([
            ...known.map((s) => s.known[key]),
            ...(net.unknownOwners?.state === "berechnet"
              ? [net.unknownOwners[key]]
              : []),
          ]),
        ),
      ]),
    ),
    owners: owners.map(row),
    holdings: net.stakes.filter((s) => s.source === id).map(row),
    skipped: net.skipped,
  };
}
const cache = new Map();
function result(id) {
  if (cache.has(id)) return cache.get(id);
  let r;
  try {
    r = { net: view.influenceNet(id) };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    r = { unsupported: e.message };
  }
  cache.set(id, r);
  return r;
}
const priorComplex = prior("190-association-complex-influence");
const ids = [
  ...new Set([
    ...priorComplex.expandedInfluence.filter((x) => x.after).map((x) => x.id),
    "hsgv",
    "haspa",
    "haspa-finanzholding",
    "sparkasse-bremen",
    "finanzholding-sparkasse-bremen",
    "nordlb",
    "helaba",
    "sgvht",
    "frankfurter-sparkasse",
    "sgvsh",
    "sparkasse-suedholstein",
    "lbbw",
    "svbw",
    "zv-ostseesparkasse-rostock",
    "oev-online-dienste",
    "dsv",
    "glb-ohg",
    "buergschaftsbank-hamburg",
    "neue-leben-pensionskasse",
    "consal",
    "vkb",
  ]),
];
const actual = [];
for (const id of ids) {
  const r = result(id);
  const previous = atlas.influenceNet(id);
  if (!r.net) {
    actual.push({
      id,
      unsupported: r.unsupported,
      previousPublishedHash: hash(previous),
    });
    continue;
  }
  actual.push({ id, old: summary(previous, id), next: summary(r.net, id) });
}
for (const id of [
  "hsgv",
  "haspa",
  "haspa-finanzholding",
  "sparkasse-bremen",
  "finanzholding-sparkasse-bremen",
  "nordlb",
  "helaba",
  "sgvht",
  "frankfurter-sparkasse",
  "sgvsh",
  "sparkasse-suedholstein",
  "zv-ostseesparkasse-rostock",
  "oev-online-dienste",
  "dsv",
  "glb-ohg",
  "buergschaftsbank-hamburg",
  "neue-leben-pensionskasse",
])
  assert(result(id).net, `Previously demonstrated actual case blocked ${id}`);
for (const id of ["lbbw", "svbw"])
  assert(
    result(id).unsupported?.includes("Zurechnung im Einflussweg"),
    `Unproved attributed scope accepted ${id}`,
  );
for (const id of ["consal", "vkb"])
  assert(
    result(id).unsupported?.includes("vkb → consal"),
    `Unproved combined-voting scope accepted ${id}`,
  );
const pairs = [];
function pair(source, target, expected, expectedIds, open = false) {
  const up = result(target).net?.stakes.find(
      (s) => s.source === source && s.target === target,
    ),
    down = result(source).net?.stakes.find(
      (s) => s.source === source && s.target === target,
    );
  assert(up && down, `Missing real opposite direction ${source} ${target}`);
  assert(
    serialize(up.known) === serialize(down.known) &&
      serialize(up.total) === serialize(down.total) &&
      serialize(up.steps) === serialize(down.steps),
    `Real directional discrepancy ${source} ${target}`,
  );
  assert(
    (up.known.state === "berechnet"
      ? ratio(up.known.value)
      : up.known.state) === expected,
    `Wrong independent ratio ${source} ${target}`,
  );
  assert(
    up.total.state === (open ? "offen" : "berechnet"),
    `Wrong total openness ${source} ${target}`,
  );
  for (const id of expectedIds)
    assert(
      up.steps.some((s) => s.id === id),
      `Missing independent source ${id}`,
    );
  pairs.push({ source, target, up: row(up), down: row(down) });
}
pair("haspa-finanzholding", "hsgv", "7487/10000", [
  "haspa-finanzholding-haspa",
  "haspa-hsgv",
]);
pair("finanzholding-sparkasse-bremen", "hsgv", "103/500", [
  "finanzholding-sparkasse-bremen-sparkasse-bremen",
  "sparkasse-bremen-hsgv",
]);
pair(
  "haspa-finanzholding",
  "buergschaftsbank-hamburg",
  "427/2000",
  [
    "haspa-finanzholding-haspa",
    "haspa-buergschaftsbank-hamburg",
    "sgvsh-sparkasse-suedholstein",
    "sparkasse-suedholstein-buergschaftsbank-hamburg",
  ],
  true,
);
pair("finanzholding-sparkasse-bremen", "neue-leben-pensionskasse", "2/25", [
  "finanzholding-sparkasse-bremen-sparkasse-bremen",
  "sparkasse-bremen-neue-leben-pensionskasse",
]);
pair(
  "haspa-finanzholding",
  "dsv",
  "nicht erfasst",
  ["haspa-hsgv", "haspa-finanzholding-haspa", "hsgv-dsv"],
  true,
);
pair("ni", "nordlb", "184916497590/318216497531", [
  "ni-hanbg",
  "hanbg-nordlb",
  "ni-nordlb",
]);
pair("sparkassenstuetzungsfonds", "nordlb", "37833333300/318216497531", [
  "sparkassenstuetzungsfonds-gamma-treuhand",
  "gamma-nordlb",
]);
pair("sicherungsreserve", "nordlb", "37833333300/318216497531", [
  "sicherungsreserve-delta-treuhand",
  "delta-nordlb",
]);
pair("svn", "nordlb", "28253943226/318216497531", ["svn-nordlb"]);
pair("helaba", "sgvht", "777/5000", [
  "helaba-frankfurter-sparkasse",
  "frankfurter-sparkasse-sgvht",
]);
pair("helaba", "frankfurter-sparkasse", "1/1", [
  "helaba-frankfurter-sparkasse",
]);
pair("sgvsh", "sparkasse-suedholstein", "49/249", [
  "sgvsh-sparkasse-suedholstein",
]);
pair("zv-sparkasse-suedholstein", "sgvsh", "1669/10000", [
  "zv-sparkasse-suedholstein-sparkasse-suedholstein",
  "sparkasse-suedholstein-sgvsh",
]);
const hsgv = result("hsgv").net;
assert(
  ratio(hsgv.unknownOwners.value) === "453/10000" &&
    hsgv.stakes.filter((s) => s.target === "hsgv").length === 2,
  "Unknown HSGV rest incorrectly counted as vote",
);
const nord = result("nordlb").net;
assert(
  !nord.stakes.some(
    (s) => s.target === "nordlb" && s.source === "region-hannover",
  ),
  "Minority Region Hannover falsely controls SVN",
);
const oevDown = nord.stakes.find(
  (s) => s.source === "nordlb" && s.target === "oev-online-dienste",
);
const oevUp = result("oev-online-dienste").net.stakes.find(
  (s) => s.source === "ni" && s.target === "oev-online-dienste",
);
assert(
  ratio(oevDown.known.value) === "419/10000" &&
    ratio(oevUp.known.value) === "419/10000" &&
    oevDown.steps.every((p) => oevUp.steps.some((s) => p.id === s.id)),
  "OEV legal individual vs top influence discrepancy",
);
const oevAncestors = new Set([
  "oev-online-dienste",
  ...atlas.capitalChains("oev-online-dienste").holders.map((r) => r.id),
]);
assert(
  oevAncestors.has("vkb") && !oevAncestors.has("consal"),
  "Actual disjoint Consal premise changed",
);
const components = prior("190-association-cycles").components;
const actualCircles = components.flatMap((ids) =>
  ids.flatMap((id) =>
    atlas
      .profile(id)
      .stakes.rows.filter((r) => ids.includes(r.source))
      .map((r) => ({
        id: r.id,
        source: r.source,
        target: r.target,
        share: band(solver.core.step(r).share),
        noVotingMajority: r.noVotingMajority?.value ?? false,
      })),
  ),
);
assert(
  actualCircles.length === 5 && actualCircles.every((r) => !r.noVotingMajority),
  "Actual cycle basis changed",
);
for (const r of actualCircles) stepIds.add(r.id);
stepIds.add("vkb-consal");
const sources = [...stepIds].map((id) => {
  const r = byId.get(id);
  assert(r, `Missing real source ${id}`);
  return {
    id,
    proof: [
      r.capital,
      r.quote,
      r.associationShare,
      r.combined,
      r.noVotingMajority,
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
      defaultProof: old.defaultProof,
      stock: old.stock,
      previousFullProofHash: hash(old),
      exactPrevious,
      actual,
      pairs,
      oev: {
        down: row(oevDown),
        up: row(oevUp),
        ownershipAncestors: oevAncestors.size,
        vkbAncestor: true,
        consalAncestor: false,
      },
      actualCircles,
      sources,
    },
    null,
    2,
  ),
);
