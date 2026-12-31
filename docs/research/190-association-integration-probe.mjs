// Read-only stock: node docs/research/190-association-integration-probe.mjs <immutable ec99 checkout> <unchanged d808ffe tree>
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { capitalShares } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
const stock = resolve(process.argv[2]),
  baseline = resolve(process.argv[3]);
const git = (...args) =>
  execFileSync("git", ["-C", stock, ...args], { encoding: "utf8" }).trim();
const ref = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
  expected = "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
if (
  git("rev-parse", "HEAD") !== ref ||
  git("status", "--short", "--untracked-files=no")
)
  throw Error("Source tree not immutable");
const status = git("status", "--short");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const prior = (name) =>
  JSON.parse(
    readFileSync(new URL(name + "-results.json", import.meta.url), "utf8"),
  );
const run = (name, args) =>
  JSON.parse(
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL(name + "-probe.mjs", import.meta.url)), ...args],
      { encoding: "utf8", maxBuffer: 10_000_000 },
    ),
  );
function compare(label, actual, old) {
  if (actual.length !== old.length) throw Error(label + ": count changed");
  let accepted = 0;
  const changedGuards = [];
  for (let i = 0; i < actual.length; i++) {
    const a = actual[i],
      p = old[i];
    if (a.id !== p.id || !!a.unsupported !== !!p.unsupported)
      throw Error(label + ": scope changed " + a.id);
    if (!a.unsupported) {
      if (!same(a, p)) throw Error(label + ": accepted result changed " + a.id);
      accepted++;
    } else if (a.unsupported !== p.unsupported)
      changedGuards.push({
        id: a.id,
        before: p.unsupported,
        after: a.unsupported,
      });
  }
  return { accepted, changedGuards };
}
const assets = run("190-association-endpoints", [stock, baseline]),
  priorAssets = prior("190-association-endpoints");
if (!same(assets.defaultProof, priorAssets.defaultProof))
  throw Error("Default proof changed");
const assetProof = compare(
  "assets",
  [...assets.guarded, ...assets.selected, ...assets.targets],
  [...priorAssets.guarded, ...priorAssets.selected, ...priorAssets.targets],
);
const influence = run("190-association-influence", [stock]),
  priorInfluence = prior("190-association-influence");
if (
  influence.digest !== priorInfluence.digest ||
  !same(influence.hsgvDirect, priorInfluence.hsgvDirect)
)
  throw Error("Influence proof graph changed");
const influenceProof = compare(
  "influence",
  influence.results,
  priorInfluence.results,
);
const trust = run("190-association-treuhand", [stock]),
  priorTrust = prior("190-association-treuhand");
if (!same(trust, priorTrust)) throw Error("Trust acyclic proof changed");
const cyclic = run("190-association-cycles", [stock]),
  priorCyclic = prior("190-association-cycles");
for (const key of ["stock", "components", "edges", "unchangedSimple"])
  if (!same(cyclic[key], priorCyclic[key]))
    throw Error("Cycle proof changed: " + key);
const cycleProof = compare("cycles", cyclic.outcomes, priorCyclic.outcomes);
const { atlas } = await import(
  pathToFileURL(resolve(stock, "src/model.ts")).href
);
const serialize = (v) =>
  JSON.stringify(v, (_, v) => (typeof v === "bigint" ? `${v}n` : v));
const hash = (v) => createHash("sha256").update(serialize(v)).digest("hex");
if (
  hash(atlas.graph) !== expected ||
  atlas.graph.institutions.length !== 2197 ||
  atlas.graph.relationships.length !== 3350
)
  throw Error("Graph changed");
const conns = [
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
const solver = capitalShares(conns, atlas.profile, [], new Set(), {
  partition: partitionEndpoint,
  cycles: true,
});
const view = netViews(solver.core);
const ids = new Set([
  "helaba",
  "sgvht",
  "frankfurter-sparkasse",
  "sgvsh",
  "sparkasse-suedholstein",
  "nordlb",
  "lbbw",
  ...solver.core.trustees.flatMap((r) => [r.source, r.target]),
]);
const combined = [];
for (const id of ids) {
  try {
    const n = view.assetsNet(id);
    combined.push({
      id,
      accepted: true,
      owners: n.stakes.filter((s) => s.target === id).length,
      holdings: n.stakes.filter((s) => s.source === id).length,
      supported: n.supported.length,
    });
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    combined.push({ id, unsupported: e.message });
  }
}
if (
  combined.some((c) =>
    c.accepted
      ? !["mv", "lfi-mv"].includes(c.id) ||
        c.owners ||
        c.holdings ||
        c.supported
      : c.unsupported !==
        "#190: Zusammenfassung oder Zurechnung nicht freigegeben",
  )
)
  throw Error("Combined guard changed");
if (
  combined.filter((c) => c.accepted).length !== 2 ||
  hash(atlas.graph) !== expected ||
  git("rev-parse", "HEAD") !== ref ||
  git("status", "--short") !== status
)
  throw Error("Stock changed");
console.log(
  JSON.stringify(
    {
      defaultProof: assets.defaultProof,
      assetProof,
      influenceProof,
      trustProof: "exact canonical prior JSON",
      cycleProof,
      cycleSimpleAccepted: cyclic.unchangedSimple.length,
      combined,
      stock: {
        ref,
        graphHash: expected,
        institutions: 2197,
        relationships: 3350,
      },
    },
    null,
    2,
  ),
);
