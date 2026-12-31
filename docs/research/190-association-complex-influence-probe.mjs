// Read-only stock: node docs/research/190-association-complex-influence-probe.mjs <immutable ec99 checkout> <unchanged d808ffe checkout> <combined parent 2acf082 checkout>
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { capitalShares } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
const [stock, baseline, parent] = process.argv.slice(2).map((p) => resolve(p));
const git = (repo, ...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();
const stockRef = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
  expected = "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
if (
  git(stock, "rev-parse", "HEAD") !== stockRef ||
  git(stock, "status", "--short", "--untracked-files=no")
)
  throw Error("Source changed");
const status = git(stock, "status", "--short");
const serialize = (v) =>
  JSON.stringify(v, (_key, v) => (typeof v === "bigint" ? `${v}n` : v));
const hash = (v) => createHash("sha256").update(serialize(v)).digest("hex");
const prior = JSON.parse(
  readFileSync(
    new URL("190-association-group-results.json", import.meta.url),
    "utf8",
  ),
);
const candidate = JSON.parse(
  execFileSync(
    process.execPath,
    [
      fileURLToPath(
        new URL("190-association-group-probe.mjs", import.meta.url),
      ),
      stock,
      baseline,
      parent,
    ],
    { encoding: "utf8", maxBuffer: 10_000_000 },
  ),
);
const untouched = [
  "defaultProof",
  "stock",
  "parentRef",
  "combined",
  "groups",
  "mbg",
  "explanation",
];
for (const key of untouched)
  if (serialize(prior[key]) !== serialize(candidate[key]))
    throw Error(`Prior proof changed ${key}`);
for (let i = 0; i < prior.cohorts.length; i++)
  if (
    prior.cohorts[i].name !== "acyclic influence" &&
    serialize(prior.cohorts[i]) !== serialize(candidate.cohorts[i])
  )
    throw Error(
      `Prior actual assets/trust/cycle cohort changed ${prior.cohorts[i].name}`,
    );
const old = prior.cohorts.find((c) => c.name === "acyclic influence"),
  next = candidate.cohorts.find((c) => c.name === "acyclic influence");
if (serialize(old.equal) !== serialize(next.equal))
  throw Error("Prior influence accepted nets changed");
const { atlas } = await import(
  pathToFileURL(resolve(stock, "src/model.ts")).href
);
if (hash(atlas.graph) !== expected) throw Error("Graph changed");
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
const solver = capitalShares(connections, atlas.profile, [], new Set(), {
  partition: partitionEndpoint,
});
// Record the actual target whose existing guard rejects. Invoke the original
// guard unchanged; this instrumentation cannot admit a rejected calculation.
let blocked = null;
const original = solver.core.requireAcyclicNet;
solver.core.requireAcyclicNet = (id) => {
  try {
    return original(id);
  } catch (e) {
    blocked = id;
    throw e;
  }
};
const view = netViews(solver.core);
const ratio = (r) => `${r.numerator}/${r.denominator}`;
const band = (s) =>
  !s
    ? undefined
    : s.state !== "berechnet"
      ? s.state
      : [ratio(s.value), ratio(s.min), ratio(s.max)];
function result(id) {
  blocked = null;
  try {
    return { net: view.influenceNet(id) };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    const blocker = blocked;
    const scope = blocker
      ? new Set([
          blocker,
          ...atlas.capitalChains(blocker).holders.map((x) => x.id),
          ...atlas.capitalChains(blocker).investments.map((x) => x.id),
        ])
      : new Set();
    const components = [
      ...new Set(
        [...scope]
          .map((i) => [...solver.circleAt(i)].sort())
          .filter((ids) => ids.length > 1)
          .map((ids) => ids.join(",")),
      ),
    ].map((ids) => ids.split(","));
    return { unsupported: e.message, blocker, components };
  }
}
const actual = [];
const stepIds = new Set();
for (const id of [
  "hsgv",
  "haspa",
  "haspa-finanzholding",
  "sparkasse-bremen",
  "nordlb",
  "sbv",
  "szv",
  "lbbw",
  "svbw",
  "zv-ostseesparkasse-rostock",
]) {
  const r = result(id);
  if (!r.net) {
    actual.push({ id, ...r });
    continue;
  }
  const lines = [];
  for (const s of r.net.stakes.filter(
    (s) => s.target === id || s.source === id,
  )) {
    const other = s.target === id ? s.source : s.target;
    const reverse = result(other);
    const row = reverse.net?.stakes.find(
      (t) => t.source === s.source && t.target === s.target,
    );
    for (const step of s.steps) {
      const rel = byId.get(step.id);
      if (!rel || rel.source !== step.from || rel.target !== step.to)
        throw Error(`Unproved influence step ${step.id}`);
      stepIds.add(step.id);
    }
    if (
      row &&
      (serialize(row.known) !== serialize(s.known) ||
        serialize(row.steps) !== serialize(s.steps))
    )
      throw Error(`Actual supported direction differs ${s.source} ${s.target}`);
    lines.push({
      source: s.source,
      target: s.target,
      known: band(s.known),
      total: band(s.total),
      attributed: s.attributed,
      steps: s.steps.map((s) => s.id),
      reasons: s.reasons ? JSON.parse(serialize(s.reasons)) : undefined,
      reverse: row
        ? { known: band(row.known), steps: row.steps.map((s) => s.id) }
        : reverse.unsupported
          ? { ...reverse }
          : { unrepresented: true },
    });
  }
  actual.push({
    id,
    netHash: hash(r.net),
    unknownOwners: band(r.net.unknownOwners),
    lines,
  });
}
const directHsgv = atlas.profile("hsgv").stakes.rows.map((r) => ({
  id: r.id,
  bp: r.bp,
  share: band(solver.core.step(r).share),
  proof: [...(r.quote?.evidence ?? []), ...(r.capital?.evidence ?? [])].map(
    (e) => [e.source, e.location, e.extract],
  ),
}));
if (directHsgv.find((r) => r.id === "haspa-hsgv")?.bp !== 7487)
  throw Error("HSGV source changed");
for (const id of ["sbv", "szv"])
  if (!actual.find((x) => x.id === id)?.lines?.length)
    throw Error(`Missing actual positive ${id}`);
for (const id of ["hsgv", "haspa", "sparkasse-bremen", "nordlb"])
  if (!actual.find((x) => x.id === id)?.unsupported?.includes("Kreis"))
    throw Error(`Unproved cycle became accepted ${id}`);
for (const id of ["lbbw", "svbw"])
  if (!actual.find((x) => x.id === id)?.unsupported?.includes("Zurechnung"))
    throw Error(`Unproved attributed scope became accepted ${id}`);
const sources = [...stepIds].map((id) => {
  const r = byId.get(id);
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
if (
  hash(atlas.graph) !== expected ||
  git(stock, "status", "--short") !== status ||
  git(stock, "rev-parse", "HEAD") !== stockRef
)
  throw Error("Immutable graph changed");
console.log(
  JSON.stringify(
    {
      defaultProof: candidate.defaultProof,
      stock: candidate.stock,
      unchangedAssetTrustCycleCohorts: candidate.cohorts
        .filter((c) => c.name !== "acyclic influence")
        .map((c) => ({ name: c.name, hash: hash(c) })),
      previousInfluenceAccepted: next.equal,
      expandedInfluence: next.changed,
      actual,
      directHsgv,
      sources,
    },
    null,
    2,
  ),
);
