// Read-only sources: node docs/research/190-association-endpoints-probe.mjs <immutable ec99 checkout> <unchanged d808ffe tree>
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { atlas as defaultAtlas } from "../../src/model.ts";
import { capitalShares, add } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
const stock = resolve(process.argv[2]),
  baseline = resolve(process.argv[3]);
const git = (repo, ...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();
const ref = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
  baseTree = "dc57981d39d90833e1f3df6546db1fb136a685a7";
if (
  git(stock, "rev-parse", "HEAD") !== ref ||
  git(baseline, "rev-parse", "HEAD^{tree}") !== baseTree ||
  git(stock, "status", "--short", "--untracked-files=no") ||
  git(baseline, "status", "--short", "--untracked-files=no")
)
  throw Error("Source tree not immutable");
const initialStatus = [
  git(stock, "status", "--short"),
  git(baseline, "status", "--short"),
];
const serialize = (v) =>
  JSON.stringify(v, (_, v) => (typeof v === "bigint" ? `${v}n` : v));
const hash = (v) => createHash("sha256").update(serialize(v)).digest("hex");
const { atlas: oldDefault } = await import(
  pathToFileURL(resolve(baseline, "src/model.ts")).href
);
if (serialize(defaultAtlas.graph) !== serialize(oldDefault.graph))
  throw Error("Default graph changed");
const defaultDigest = createHash("sha256"),
  changed = [];
let defaultCount = 0;
for (const { id } of oldDefault.graph.institutions)
  for (const mode of ["assetsNet", "influenceNet", "capitalNet"]) {
    const a = serialize(oldDefault[mode](id)),
      b = serialize(defaultAtlas[mode](id));
    if (a !== b) changed.push({ id, mode });
    defaultDigest.update(a);
    defaultCount++;
  }
const defaultProof = {
  institutions: oldDefault.graph.institutions.length,
  relationships: oldDefault.graph.relationships.length,
  count: defaultCount,
  changes: changed,
  oldDigest: defaultDigest.digest("hex"),
};
if (
  changed.length ||
  defaultProof.count !== 3279 ||
  defaultProof.oldDigest !==
    "37d7bc16a99d9048b700de83c8862ceaba074f6b23a6608acddb7dde26badbea"
)
  throw Error("Default nets changed");
const { atlas } = await import(
  pathToFileURL(resolve(stock, "src/model.ts")).href
);
const expected =
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
if (
  hash(atlas.graph) !== expected ||
  atlas.graph.institutions.length !== 2197 ||
  atlas.graph.relationships.length !== 3350
)
  throw Error("Immutable graph mismatch");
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
const view = netViews(
  capitalShares(conns, atlas.profile, [], new Set(), {
    partition: partitionEndpoint,
  }).core,
);
const fixed = [
  "landessparkasse-oldenburg",
  "kreissparkasse-steinfurt",
  "sparkasse-hellweg-lippe",
  "rheinhessen-sparkasse",
  "sparkasse-goettingen",
  "sparkasse-paderborn-detmold-hoexter",
  "zv-sparkasse-goettingen",
  "zv-sparkasse-paderborn-detmold-hoexter",
  "nordlb",
  "helaba",
  "lbbw",
  "sgvsh",
  "zv-sparkasse-oldenburg",
];
const ratio = (r) => `${r.numerator}/${r.denominator}`;
// Each ratio band is [nominal, minimum, maximum]; step IDs refer to the unchanged graph.
const band = (s) =>
  !s
    ? undefined
    : s.state !== "berechnet"
      ? s.state
      : [ratio(s.value), ratio(s.min), ratio(s.max)];
const row = (s) => ({
  source: s.source,
  target: s.target,
  known: band(s.known),
  total: band(s.total),
  unknownHolders: band(s.unknownHolders),
  unknownHolderFactor: band(s.unknownHolderFactor),
  proven: s.proven,
  steps: s.steps.map((step) => step.id),
});
function summary(net, id) {
  const owners = net.stakes.filter((s) => s.target === id);
  const known = owners.filter((s) => s.known.state === "berechnet");
  return {
    ownerRows: owners.map(row),
    sum: Object.fromEntries(
      ["value", "min", "max"].map((k) => [
        k,
        ratio(
          add([
            ...known.map((s) => s.known[k]),
            ...(net.unknownOwners?.state === "berechnet"
              ? [net.unknownOwners[k]]
              : []),
          ]),
        ),
      ]),
    ),
    unknownOwners: band(net.unknownOwners),
    downCount: net.stakes.filter((s) => s.source === id).length,
  };
}
function check(id) {
  try {
    return {
      id,
      old: summary(atlas.assetsNet(id), id),
      next: summary(view.assetsNet(id), id),
    };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    return { id, unsupported: e.message };
  }
}
const guarded = fixed.map(check);
const candidates = atlas.graph.institutions
  .filter((i) => i.kind === "Verband")
  .map((i) => {
    const chains = atlas.capitalChains(i.id);
    return {
      id: i.id,
      holders: chains.holders.length,
      investments: chains.investments.length,
    };
  })
  .filter((c) => c.holders > 0 && c.investments > 0)
  .sort(
    (a, b) =>
      a.holders + a.investments - b.holders - b.investments ||
      a.id.localeCompare(b.id),
  )
  .slice(0, 20);
const selected = candidates.map((c) => ({ ...c, ...check(c.id) }));
const targets = [];
for (const c of candidates.slice(0, 12))
  for (const { target } of atlas
    .profile(c.id)
    .sponsorships.filter((r) => r.soleHolder)) {
    const checked = check(target);
    if (checked.unsupported) {
      targets.push({ verband: c.id, ...checked });
      continue;
    }
    const downOld = atlas
        .assetsNet(c.id)
        .stakes.find((s) => s.target === target),
      downNext = view.assetsNet(c.id).stakes.find((s) => s.target === target);
    targets.push({
      verband: c.id,
      ...checked,
      downOld: downOld ? row(downOld) : null,
      downNext: downNext ? row(downNext) : null,
    });
  }
const success = (xs) => xs.filter((x) => !x.unsupported).length;
if (
  success(guarded) !== 0 ||
  success(selected) !== 12 ||
  success(targets) !== 12 ||
  targets.some(
    (t) => t.next.sum.value !== "1/1" || t.downNext.known[0] !== "1/1",
  )
)
  throw Error("Unexpected bounded proof result");
if (
  hash(atlas.graph) !== expected ||
  git(stock, "status", "--short") !== initialStatus[0] ||
  git(baseline, "status", "--short") !== initialStatus[1]
)
  throw Error("Read-only source changed");
console.log(
  JSON.stringify(
    {
      defaultProof,
      stock: {
        ref,
        graphHash: expected,
        institutions: 2197,
        relationships: 3350,
      },
      guarded,
      selected,
      targets,
    },
    null,
    2,
  ),
);
