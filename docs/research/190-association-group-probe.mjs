// Read-only stock: node docs/research/190-association-group-probe.mjs <immutable ec99 checkout> <unchanged d808ffe checkout> <combined parent 2acf082 checkout>
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { capitalShares, add } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
import { atlas as defaultAtlas } from "../../src/model.ts";
const [stock, baseline, parent] = process.argv.slice(2).map((p) => resolve(p));
const git = (repo, ...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();
const status = [stock, baseline, parent].map((repo) =>
  git(repo, "status", "--short"),
);
const stockRef = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560";
const parentRef = "2acf082448ada6129f505d89b47621197dab2ae7";
if (
  git(stock, "rev-parse", "HEAD") !== stockRef ||
  git(baseline, "rev-parse", "HEAD^{tree}") !==
    "dc57981d39d90833e1f3df6546db1fb136a685a7" ||
  git(parent, "rev-parse", "HEAD") !== parentRef ||
  [stock, baseline, parent].some((repo) =>
    git(repo, "status", "--short", "--untracked-files=no"),
  )
)
  throw Error("Immutable input mismatch");
const imp = (repo, path) => import(pathToFileURL(resolve(repo, path)).href);
const { atlas } = await imp(stock, "src/model.ts");
const { atlas: oldDefault } = await imp(baseline, "src/model.ts");
const { capitalShares: oldSolver } = await imp(parent, "src/shares.ts");
const { partitionEndpoint: oldPartition } = await imp(
  parent,
  "src/owner-partition.ts",
);
const { netViews: oldView } = await imp(parent, "src/views.ts");
const serialize = (v) =>
  JSON.stringify(v, (_key, v) => (typeof v === "bigint" ? `${v}n` : v));
const hash = (v) => createHash("sha256").update(serialize(v)).digest("hex");
const stockDigest =
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
if (
  hash(atlas.graph) !== stockDigest ||
  serialize(defaultAtlas.graph) !== serialize(oldDefault.graph)
)
  throw Error("Graph changed");
const defaultHash = createHash("sha256");
let defaultCount = 0;
for (const { id } of oldDefault.graph.institutions)
  for (const mode of ["assetsNet", "influenceNet", "capitalNet"]) {
    const old = serialize(oldDefault[mode](id)),
      fresh = serialize(defaultAtlas[mode](id));
    if (old !== fresh) throw Error(`Default changed ${id} ${mode}`);
    defaultHash.update(old);
    defaultCount++;
  }
const defaultProof = { count: defaultCount, digest: defaultHash.digest("hex") };
if (
  defaultCount !== 3279 ||
  defaultProof.digest !==
    "37d7bc16a99d9048b700de83c8862ceaba074f6b23a6608acddb7dde26badbea"
)
  throw Error("Default proof changed");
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
const views = {};
for (const cycles of [false, true]) {
  const old = oldSolver(connections, atlas.profile, [], new Set(), {
    partition: oldPartition,
    cycles,
  });
  const next = capitalShares(connections, atlas.profile, [], new Set(), {
    partition: partitionEndpoint,
    cycles,
  });
  views[String(cycles)] = {
    old: oldView(old.core),
    next: netViews(next.core),
    solver: next,
  };
}
const cache = new Map();
function result(which, cycles, mode, id) {
  const key = [which, cycles, mode, id].join("|");
  if (cache.has(key)) return cache.get(key);
  let result;
  try {
    result = { net: views[String(cycles)][which][mode](id) };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    result = { unsupported: e.message };
  }
  cache.set(key, result);
  return result;
}
const ratio = (r) => `${r.numerator}/${r.denominator}`;
const band = (s) =>
  !s
    ? undefined
    : s.state !== "berechnet"
      ? s.state
      : [ratio(s.value), ratio(s.min), ratio(s.max)];
const owners = (net, id) => net.stakes.filter((s) => s.target === id);
function summarize(net, id) {
  const rows = owners(net, id);
  const known = rows.filter((s) => s.known.state === "berechnet");
  for (const row of net.stakes)
    for (const step of row.steps) {
      const r = byId.get(step.id);
      if (!r || r.source !== step.from || r.target !== step.to)
        throw Error(`Unproved step ${step.id}`);
    }
  return {
    netHash: hash(net),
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
    unknownOwners: band(net.unknownOwners),
    ownerRows: rows.map((s) => ({
      source: s.source,
      known: band(s.known),
      total: band(s.total),
      attributed: s.attributed,
      unknownHolders: band(s.unknownHolders),
      steps: s.steps.map((s) => s.id),
    })),
    holdings: net.stakes.filter((s) => s.source === id).length,
  };
}
const prior = (name) =>
  JSON.parse(
    readFileSync(
      new URL(`190-association-${name}-results.json`, import.meta.url),
      "utf8",
    ),
  );
const endpoints = prior("endpoints"),
  influence = prior("influence"),
  cycles = prior("cycles"),
  trust = prior("treuhand");
const cohorts = [
  {
    name: "acyclic assets",
    cycles: false,
    mode: "assetsNet",
    ids: [
      ...new Set(
        [...endpoints.guarded, ...endpoints.selected, ...endpoints.targets].map(
          (x) => x.id,
        ),
      ),
    ],
  },
  {
    name: "acyclic influence",
    cycles: false,
    mode: "influenceNet",
    ids: influence.results.map((x) => x.id),
  },
  {
    name: "acyclic trust",
    cycles: false,
    mode: "assetsNet",
    ids: trust.results.map((x) => x.id),
  },
  {
    name: "cyclic assets",
    cycles: true,
    mode: "assetsNet",
    ids: [
      ...new Set(
        [...cycles.outcomes, ...cycles.unchangedSimple].map((x) => x.id),
      ),
    ],
  },
  {
    name: "complex actual assets",
    cycles: true,
    mode: "assetsNet",
    ids: [
      ...new Set([
        ...cycles.components.flat(),
        "nordlb",
        "lbbw",
        "mbg-mv",
        ...trust.results.map((x) => x.id),
      ]),
    ],
  },
];
const findings = [];
for (const cohort of cohorts) {
  const equal = [];
  const changed = [];
  for (const id of cohort.ids) {
    const p = result("old", cohort.cycles, cohort.mode, id),
      n = result("next", cohort.cycles, cohort.mode, id);
    if (p.net) {
      if (!n.net || serialize(n.net) !== serialize(p.net))
        throw Error(`Old accepted result changed ${cohort.name} ${id}`);
      equal.push({ id, hash: hash(p.net) });
    } else if (n.net) {
      changed.push({
        id,
        before: p.unsupported,
        previousPublished: summarize(atlas[cohort.mode](id), id),
        next: summarize(n.net, id),
      });
    } else changed.push({ id, before: p.unsupported, after: n.unsupported });
  }
  findings.push({ name: cohort.name, equal, changed });
}
const combined = connections
  .filter((r) => r.combined)
  .map((r) => ({
    id: r.id,
    source: r.source,
    target: r.target,
    value: r.combined.value,
    bp: r.bp,
    proof: [
      ...(r.combined.evidence ?? []),
      ...(r.quote?.evidence ?? []),
      ...(r.capital?.evidence ?? []),
    ].map((e) => [e.source, e.location]),
  }));
const groups = atlas.graph.institutions.flatMap((i) =>
  atlas.profile(i.id).structure.groups.map((g) => ({
    target: i.id,
    id: g.id,
    members: g.members.map((r) => r.id),
    published: g.published.value,
    proof: g.published.evidence.map((e) => [e.source, e.location]),
  })),
);
const mbg = atlas.profile("mbg-mv").stakes.rows.map((r) => ({
  id: r.id,
  bp: r.bp,
  source: r.source,
  proof: [...(r.capital?.evidence ?? []), ...(r.quote?.evidence ?? [])].map(
    (e) => [e.source, e.location],
  ),
}));
// Exact independent rational oracle for the real nominal changes. The raw
// path contributions below are regrouped by their final legal holding or by
// the upstream Provinzial ownership branch; no inferred ownership weights.
const cyclic = views.true.solver;
const original = capitalShares(connections, atlas.profile);
function contribution(solver, target, key) {
  const parts = new Map();
  for (const row of solver
    .capitalNet(target)
    .stakes.filter((r) => r.target === target))
    for (const p of row.share.paths.filter(
      (p) => p.counted && p.share.state === "berechnet",
    )) {
      const k = key(p);
      if (k) (parts.get(k) ?? parts.set(k, []).get(k)).push(p.share.value);
    }
  return Object.fromEntries(
    [...parts].map(([key, ratios]) => [key, ratio(add(ratios))]),
  );
}
const last = (p) => p.steps.at(-1).id;
const provinzial = (p) =>
  last(p) === "provinzial-nord-brandkasse-beteiligungsgesellschaft-mbg-mv"
    ? p.steps.find(
        (s) =>
          s.target === "provinzial-holding" ||
          s.target === "provinzial-rheinland-holding",
      )?.id
    : null;
const contributions = Object.fromEntries(
  [
    ["mbg", "mbg-mv", last],
    ["helaba", "helaba", last],
    ["nordlb", "nordlb", last],
    ["provinzial", "mbg-mv", provinzial],
  ].map(([key, target, group]) => [
    key,
    {
      old: contribution(original, target, group),
      next: contribution(cyclic, target, group),
    },
  ]),
);
const q = (n, d = 1n) => {
  let a = n < 0n ? -n : n,
    b = d;
  while (b) [a, b] = [b, a % b];
  return [n / a, d / a];
};
const parse = (s) => q(...s.split("/").map(BigInt));
const plus = (a, b) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const times = (a, b) => q(a[0] * b[0], a[1] * b[1]);
const show = (r) => r.join("/");
const assert = (condition, message) => {
  if (!condition) throw Error(message);
};
function knownSum(id) {
  const n = result("next", true, "assetsNet", id).net;
  return summarize(n, id).ownerSum.value;
}
const steinfurt = knownSum("kreissparkasse-steinfurt"),
  rheinhessen = knownSum("rheinhessen-sparkasse");
assert(
  steinfurt === "999/1000" && rheinhessen === "10001/10000",
  "Published rounded basis changed",
);
const svwlMissing = times(q(1n, 1000n), q(171n, 5000n));
const svrpExcess = times(q(1n, 10000n), q(1n, 10n));
assert(
  knownSum("svwl") === show(plus(q(1n), q(-svwlMissing[0], svwlMissing[1]))),
  "SVWL residual total mismatch",
);
assert(
  knownSum("svrp") === show(plus(q(1n), svrpExcess)),
  "SVRP residual total mismatch",
);
const helabaDelta = times(
  times(
    parse(contributions.helaba.old["svwl-helaba"]),
    q(-svwlMissing[0], svwlMissing[1]),
  ),
  q(10000n, 9223n),
);
const mbgDelta = plus(
  q(1n, 20n),
  plus(
    times(
      parse(contributions.provinzial.old["svwl-provinzial-holding"]),
      q(-svwlMissing[0], svwlMissing[1]),
    ),
    times(
      parse(contributions.provinzial.old["svrp-provinzial-rheinland-holding"]),
      svrpExcess,
    ),
  ),
);
const mbgOld = complexOld("mbg-mv");
function complexOld(id) {
  return findings.at(-1).changed.find((x) => x.id === id).previousPublished
    .ownerSum.value;
}
assert(
  show(plus(q(1n), helabaDelta)) === knownSum("helaba"),
  "Helaba nominal remainder unexplained",
);
assert(
  show(plus(parse(mbgOld), mbgDelta)) === knownSum("mbg-mv"),
  "MBG nominal remainder unexplained",
);
assert(
  contributions.mbg.old["nordlb-mbg-mv"] === "13/50" &&
    contributions.mbg.next["nordlb-mbg-mv"] === "13/50" &&
    contributions.mbg.next["ostseesparkasse-rostock-mbg-mv"] === "1/20" &&
    !contributions.mbg.old["ostseesparkasse-rostock-mbg-mv"],
  "MBG direct holdings not conserved",
);
const pairs = [];
for (const [source, target, expectedEqual] of [
  ["ni", "nordlb", true],
  ["sparkassenstuetzungsfonds", "nordlb", true],
  ["sicherungsreserve", "nordlb", true],
  ["region-hannover", "nordlb", true],
  ["svn", "nordlb", false],
  ["zv-ostseesparkasse-rostock", "mbg-mv", true],
  ["helaba", "frankfurter-sparkasse", false],
  ["sgvsh", "sparkasse-suedholstein", false],
]) {
  const up = result("next", true, "assetsNet", target),
    down = result("next", true, "assetsNet", source);
  if (!up.net || !down.net) {
    pairs.push({
      source,
      target,
      unsupported: up.unsupported ?? down.unsupported,
    });
    continue;
  }
  const u = up.net.stakes.find(
      (s) => s.source === source && s.target === target,
    ),
    d = down.net.stakes.find((s) => s.source === source && s.target === target);
  if (!u || !d) {
    pairs.push({
      source,
      target,
      up: u ? band(u.known) : null,
      down: d ? band(d.known) : null,
      upSteps: u?.steps.map((s) => s.id),
      downSteps: d?.steps.map((s) => s.id),
    });
    continue;
  }
  if (expectedEqual)
    assert(
      serialize(u.known) === serialize(d.known) &&
        serialize(u.steps) === serialize(d.steps),
      `Direction mismatch ${source} ${target}`,
    );
  pairs.push({
    source,
    target,
    up: band(u.known),
    down: band(d.known),
    upUnknownFactor: band(u.unknownHolderFactor),
    upSteps: u.steps.map((s) => s.id),
    downSteps: d.steps.map((s) => s.id),
  });
}
// Former circular hard endpoints keep the nominal 100%, with conservative
// corrected upstream bands; individually held legal downstream shares remain
// exact. SGVSH is fully expanded and hence absent as a residual upstream.
const ffm = pairs.find(
  (p) => p.source === "helaba" && p.target === "frankfurter-sparkasse",
);
assert(
  serialize(ffm.up) === serialize(["1/1", "36891/36893", "36893/36891"]) &&
    serialize(ffm.down) === serialize(["1/1", "1/1", "1/1"]) &&
    serialize(ffm.upSteps) === serialize(ffm.downSteps),
  "FFM retained circle endpoint changed",
);
const sued = pairs.find(
  (p) => p.source === "sgvsh" && p.target === "sparkasse-suedholstein",
);
assert(
  sued.up === null &&
    serialize(sued.down) === serialize(["49/249", "49/249", "49/249"]),
  "SGVSH fully expanded/individual legal holding changed",
);
const north = pairs.find((p) => p.source === "svn"),
  han = pairs.find((p) => p.source === "region-hannover");
assert(
  show(times(parse(north.down[0]), q(427n, 1250n))) === north.up[0] &&
    show(times(parse(north.down[0]), q(833n, 5000n))) === han.up[0],
  "SVN residual/Region Hannover hand check failed",
);
const rostock = pairs.find((p) => p.target === "mbg-mv");
const rostockOnward = times(
  times(q(2571n, 10000n), parse(contributions.nordlb.next["szv-nordlb"])),
  q(13n, 50n),
);
assert(
  show(plus(q(1n, 20n), rostockOnward)) === rostock.up[0],
  "Rostock distinct onward path failed",
);
const sources = [
  ...new Set([
    ...pairs.flatMap((p) => [...(p.upSteps ?? []), ...(p.downSteps ?? [])]),
    "svwl-helaba",
    "kreissparkasse-steinfurt-svwl",
    "rheinhessen-sparkasse-mitglied-svrp",
    "svwl-provinzial-holding",
    "svrp-provinzial-rheinland-holding",
    ...cycles.edges.map((edge) => edge.id),
    ...atlas
      .profile("zv-kreissparkasse-steinfurt")
      .stakes.rows.map((r) => r.id),
    ...atlas.profile("zv-rheinhessen-sparkasse").stakes.rows.map((r) => r.id),
  ]),
].flatMap((id) => {
  const r = byId.get(id);
  if (!r) throw Error(`Missing source relationship ${id}`);
  const facts = [
    r.capital,
    r.quote,
    r.associationShare,
    r.roles?.find((x) => ["Trägerschaft", "Treuhand"].includes(x.value)),
  ].filter(Boolean);
  return [
    {
      id,
      proof: facts
        .flatMap((f) => f.evidence ?? [])
        .map((e) => [e.source, e.location]),
    },
  ];
});
const explanation = {
  contributions,
  steinfurt,
  rheinhessen,
  svwlMissing: show(svwlMissing),
  svrpExcess: show(svrpExcess),
  helabaDelta: show(helabaDelta),
  mbgDelta: show(mbgDelta),
  rostockOnward: show(rostockOnward),
  pairs,
  sources,
};
if (
  hash(atlas.graph) !== stockDigest ||
  [stock, baseline, parent].some(
    (repo, i) => git(repo, "status", "--short") !== status[i],
  )
)
  throw Error("Source changed");
console.log(
  JSON.stringify(
    {
      defaultProof,
      stock: {
        ref: stockRef,
        hash: stockDigest,
        institutions: atlas.graph.institutions.length,
        relationships: atlas.graph.relationships.length,
      },
      parentRef,
      cohorts: findings,
      combined,
      groups,
      mbg,
      explanation,
    },
    null,
    2,
  ),
);
