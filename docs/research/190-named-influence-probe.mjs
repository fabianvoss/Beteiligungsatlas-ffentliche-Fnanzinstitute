// Read-only stock: node docs/research/190-named-influence-probe.mjs <immutable ec99 checkout> <unchanged d808ffe checkout> <combined parent 2acf082 checkout>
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
const old = prior("190-association-influence-cycles");
const priorRun = JSON.parse(
  execFileSync(
    process.execPath,
    [
      fileURLToPath(
        new URL("190-association-influence-cycles-probe.mjs", import.meta.url),
      ),
      stock,
      baseline,
      parent,
    ],
    { encoding: "utf8", maxBuffer: 20_000_000 },
  ),
);
assert(
  serialize(old) === serialize(priorRun),
  "Prior complete immutable proof changed without the named influence selector",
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
const policy = [
  {
    id: "svbw-lbbw",
    kind: "statutory-voting",
    evidence: [
      {
        source: "lbbw-satzung",
        location: "§ 3 Abs. 2 Buchst. a, § 3 Abs. 3 · S. 2; § 10 Abs. 4 · S. 5",
      },
    ],
  },
  {
    id: "vkb-consal",
    kind: "group-capital-proxy",
    evidence: [
      {
        source: "vkb-aoer-gb-2025",
        location:
          "Anhang · Anteilsbesitz · PDF-S. 55–56 · Spaltenüberschrift * / Fußnote",
      },
    ],
  },
  {
    id: "vkb-vkb-pensionskasse",
    kind: "group-capital-proxy",
    evidence: [
      {
        source: "vkb-aoer-gb-2025",
        location:
          "Anhang · Anteilsbesitz · PDF-S. 56 · Spaltenüberschrift * / Fußnote",
      },
    ],
  },
];
const solvers = {};
for (const cycles of [false, true]) {
  const base = {
    partition: partitionEndpoint,
    cycles,
    influenceCycles: true,
    nonDivisibleAttributed: ["svbw-lbbw"],
  };
  const old = capitalShares(connections, atlas.profile, [], new Set(), base),
    next = capitalShares(connections, atlas.profile, [], new Set(), {
      ...base,
      influenceAttributions: policy,
    });
  solvers[String(cycles)] = {
    old,
    next,
    oldView: netViews(old.core),
    nextView: netViews(next.core),
  };
}
const mode = solvers.true,
  view = mode.nextView;
const priorLbbw = prior("190-lbbw-attributed");
const exactPrevious = [];
for (const cohort of priorLbbw.verifiedPreviousPolicyEnabled) {
  const cycles =
    (cohort.name.includes("cyclic assets") &&
      !cohort.name.includes("acyclic")) ||
    cohort.name === "complex actual assets";
  const m = cohort.name.includes("influence") ? "influenceNet" : "assetsNet";
  const current = solvers[String(cycles)].nextView;
  for (const n of cohort.nets) {
    const result = current[m](n.id);
    assert(
      hash(result) === n.hash,
      `Previous accepted result changed in named policy ${cohort.name} ${n.id}`,
    );
  }
  exactPrevious.push({ name: cohort.name, count: cohort.nets.length });
}
const priorNew = old.actual.filter((x) => x.next);
for (const n of priorNew)
  assert(
    hash(view.influenceNet(n.id)) === n.next.netHash,
    `Previous influence-cycle positive changed ${n.id}`,
  );
for (const cycles of [false, true]) {
  const s = solvers[String(cycles)],
    expected = priorLbbw.actual.find((x) => x.cycles === cycles);
  assert(
    hash(s.nextView.assetsNet("lbbw")) === expected.lbbw.hash &&
      hash(s.nextView.assetsNet("svbw")) === expected.svbw.hash,
    "LBBW economic policy changed",
  );
}
const ratio = (r) => `${r.numerator}/${r.denominator}`;
const band = (s) =>
  !s
    ? undefined
    : s.state !== "berechnet"
      ? s.state
      : [ratio(s.value), ratio(s.min), ratio(s.max)];
const stepIds = new Set(policy.map((p) => p.id));
const row = (s) => ({
  source: s.source,
  target: s.target,
  known: band(s.known),
  total: band(s.total),
  attributed: s.attributed,
  proven: s.proven,
  influenceAttributions: s.influenceAttributions
    ? JSON.parse(serialize(s.influenceAttributions))
    : undefined,
  nonAdditiveWithGroups: s.nonAdditiveWithGroups,
  steps: s.steps.map((p) => ({
    id: p.id,
    from: p.from,
    to: p.to,
    share: band(p.share),
    influenceAttribution: p.influenceAttribution
      ? JSON.parse(serialize(p.influenceAttribution))
      : undefined,
    containedInGroup: p.containedInGroup,
  })),
  reasons: s.reasons ? JSON.parse(serialize(s.reasons)) : undefined,
});
function summary(net, id) {
  for (const r of [...net.stakes, ...(net.skippedInfluenceAttributions ?? [])])
    for (const step of r.steps) {
      const rel = byId.get(step.id);
      assert(
        rel && rel.source === step.from && rel.target === step.to,
        `Unproved source edge ${step.id}`,
      );
      stepIds.add(step.id);
    }
  return {
    netHash: hash(net),
    unknownOwners: band(net.unknownOwners),
    owners: net.stakes.filter((s) => s.target === id).map(row),
    holdings: net.stakes.filter((s) => s.source === id).map(row),
    skippedInfluenceAttributions: net.skippedInfluenceAttributions?.map(row),
    skipped: net.skipped,
  };
}
const ids = [
  "lbbw",
  "svbw",
  "consal",
  "vkb",
  "vkb-pensionskasse",
  "vbg",
  "bayerische-beamtenkrankenkasse",
  "union-krankenversicherung",
  "union-reiseversicherung",
  "beteiligungsgesellschaft-sparkassen-sachsen",
];
const actual = [];
for (const id of ids) {
  const n = view.influenceNet(id);
  let previous;
  try {
    previous = summary(mode.oldView.influenceNet(id), id);
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    previous = { unsupported: e.message };
  }
  actual.push({ id, previous, next: summary(n, id) });
}
const proofPairs = [];
function pair(
  source,
  target,
  expected,
  expectedIds,
  open = false,
  skipped = false,
) {
  const up = view
    .influenceNet(target)
    .stakes.find((s) => s.source === source && s.target === target);
  const sourceNet = view.influenceNet(source);
  const down = skipped
    ? sourceNet.skippedInfluenceAttributions?.find(
        (s) => s.source === source && s.target === target,
      )
    : sourceNet.stakes.find((s) => s.source === source && s.target === target);
  assert(up && down, `Missing actual direction ${source} ${target}`);
  assert(
    serialize(up.known) === serialize(down.known) &&
      serialize(up.total) === serialize(down.total) &&
      serialize(up.steps) === serialize(down.steps) &&
      serialize(up.influenceAttributions) ===
        serialize(down.influenceAttributions),
    `Actual directional proof differs ${source} ${target}`,
  );
  assert(
    ratio(up.known.value) === expected &&
      up.total.state === (open ? "offen" : "berechnet"),
    `Incorrect independently expected amount ${source} ${target}`,
  );
  for (const id of expectedIds)
    assert(
      up.steps.some((s) => s.id === id),
      `Missing independently expected source ${id}`,
    );
  proofPairs.push({
    source,
    target,
    up: row(up),
    down: row(down),
    downInformationalSkipped: skipped,
  });
}
pair("svbw", "lbbw", "141217335177/348391286765", ["svbw-lbbw"]);
pair("vbg", "consal", "357/500", ["vbg-vkb", "vkb-consal"], true, true);
pair("vbg", "vkb-pensionskasse", "1/1", ["vbg-vkb", "vkb-vkb-pensionskasse"]);
for (const id of [
  "bayerische-beamtenkrankenkasse",
  "union-krankenversicherung",
  "union-reiseversicherung",
]) {
  const up = view
    .influenceNet(id)
    .stakes.find((s) => s.source === "vbg" && s.target === id);
  assert(up, `Missing VBG downstream ${id}`);
  const legal = atlas
    .profile(id)
    .stakes.rows.find((r) => r.source === "consal");
  assert(legal, `Missing actual Consal direct child ${id}`);
  pair("vbg", id, "1/1", ["vbg-vkb", "vkb-consal", legal.id]);
  assert(
    up.influenceAttributions.some(
      (p) => p.proof.id === "vkb-consal" && !p.countedAtTarget,
    ),
    "Group proof was projected as a new downstream amount",
  );
}
const consal = view.influenceNet("consal");
const g = consal.stakes.find(
  (s) => s.source === "vbg" && s.target === "consal",
);
const cross = consal.stakes.find(
  (s) =>
    s.source === "beteiligungsgesellschaft-sparkassen-sachsen" &&
    s.target === "consal",
);
assert(
  g.influenceAttributions[0].proof.directVoting === false &&
    g.influenceAttributions[0].proof.directEconomic === "offen" &&
    serialize(g.influenceAttributions[0].possibleOverlap) ===
      serialize(["sv-sachsen-allgemeine-consal"]) &&
    g.influenceAttributions[0].contained.length === 0,
  "Actual potential group overlap lost",
);
assert(
  cross.known.bp === 40 &&
    cross.total.state === "offen" &&
    serialize(cross.nonAdditiveWithGroups) === serialize(["vkb-consal"]),
  "Separate proven minority vote was lost or double added",
);
const disjoint = consal.stakes.filter(
  (s) =>
    s.target === "consal" &&
    !s.nonAdditiveWithGroups?.length &&
    s.known.state === "berechnet",
);
const conservativeMin = ratio(add(disjoint.map((s) => s.known.value)));
assert(
  conservativeMin === "2459/2500",
  "Possible-overlap non-additive conservative nominal amount changed",
);
const vk = view
  .influenceNet("vkb")
  .skippedInfluenceAttributions.find((s) => s.target === "consal");
assert(
  vk.known.bp === 7140 &&
    vk.total.state === "offen" &&
    vk.steps.length === 1 &&
    vk.steps[0].id === "vkb-consal",
  "Original reported group context not retained from VKB",
);
const economic = [];
for (const p of policy) {
  const r = byId.get(p.id),
    oldDirect = mode.old.capitalShare(r.source, r.target),
    newDirect = mode.next.capitalShare(r.source, r.target);
  assert(
    serialize(oldDirect) === serialize(newDirect),
    "Direct economic path altered by influence proof",
  );
  const results = [];
  for (const id of [r.source, r.target]) {
    let old, newNet;
    try {
      old = mode.oldView.assetsNet(id);
    } catch (e) {
      if (!String(e.message).startsWith("#190:")) throw e;
      old = { unsupported: e.message };
    }
    try {
      newNet = mode.nextView.assetsNet(id);
    } catch (e) {
      if (!String(e.message).startsWith("#190:")) throw e;
      newNet = { unsupported: e.message };
    }
    assert(serialize(old) === serialize(newNet), `Economic view changed ${id}`);
    results.push({ id, hash: hash(newNet), unsupported: newNet.unsupported });
  }
  economic.push({
    id: p.id,
    capital: {
      known: band(newDirect.known),
      direct: band(newDirect.direct),
      total: band(newDirect.total),
      attributed: newDirect.attributed,
      paths: newDirect.paths.map((p) => ({
        steps: p.steps.map((s) => s.id),
        counted: p.counted,
        contained: p.contained,
        replaced: p.replaced,
      })),
      open: newDirect.open,
    },
    results,
  });
}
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
      exactPriorNew: priorNew.map((x) => ({ id: x.id, hash: x.next.netHash })),
      policy,
      actual,
      proofPairs,
      consalNonAdditive: {
        reportedGroup: band(g.known),
        groupTotal: band(g.total),
        separateKnown: band(cross.known),
        notAddedToGroup: cross.nonAdditiveWithGroups,
        conservativeNominalMinimum: conservativeMin,
        complete: false,
      },
      economic,
      sources,
    },
    null,
    2,
  ),
);
