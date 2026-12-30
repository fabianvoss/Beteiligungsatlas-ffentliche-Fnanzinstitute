// Read-only stock: node docs/research/190-association-cycles-probe.mjs <immutable ec99 checkout>
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { capitalShares } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
const stock = resolve(process.argv[2]);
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
  throw Error("Immutable graph mismatch");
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
const solver = capitalShares(connections, atlas.profile, [], new Set(), {
  partition: partitionEndpoint,
  cycles: true,
});
const cycleView = netViews(solver.core);
const acyclicView = netViews(
  capitalShares(connections, atlas.profile, [], new Set(), {
    partition: partitionEndpoint,
  }).core,
);
const groups = new Set();
for (const i of atlas.graph.institutions) {
  const c = solver.circleAt(i.id);
  if (c.size > 1) groups.add([...c].sort().join(","));
}
const ratio = (r) => `${r.numerator}/${r.denominator}`;
const components = [...groups].map((s) => s.split(","));
const edges = components.flatMap((ids) =>
  ids
    .flatMap((id) => atlas.profile(id).stakes.rows)
    .filter((r) => ids.includes(r.source))
    .map((r) => {
      const s = solver.core.step(r);
      const facts = [
        r.capital,
        r.quote,
        r.associationShare,
        r.roles?.find((x) => x.value === "Trägerschaft"),
      ].filter(Boolean);
      return {
        id: r.id,
        from: r.source,
        to: r.target,
        basis: s.basis,
        band:
          s.share.state === "berechnet"
            ? [ratio(s.share.value), ratio(s.share.min), ratio(s.share.max)]
            : null,
        proof: facts
          .flatMap((f) => f.evidence ?? [])
          .map((e) => [e.source, e.location]),
      };
    }),
);
// All real cyclical nodes, plus the same representative larger nets; no speculative source alterations.
const attempted = [
  ...new Set([
    ...components.flat(),
    "nordlb",
    "lbbw",
    "kreissparkasse-steinfurt",
    "sparkasse-hellweg-lippe",
    "sparkasse-paderborn-detmold-hoexter",
    "zv-sparkasse-paderborn-detmold-hoexter",
  ]),
];
const outcomes = attempted.map((id) => {
  try {
    const net = cycleView.assetsNet(id);
    return {
      id,
      accepted: true,
      owners: net.stakes.filter((s) => s.target === id).length,
    };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    return { id, unsupported: e.message };
  }
});
if (
  components.length !== 2 ||
  components.flat().length !== 5 ||
  edges.length !== 5 ||
  outcomes.some((o) => o.accepted)
)
  throw Error("Unexpected bounded cycle proof result");
// Same deterministically chosen simple cases as the previous packet: `cycles` must not alter their `acyclic` results.
const simple = atlas.graph.institutions
  .filter((i) => i.kind === "Verband")
  .map((i) => {
    const c = atlas.capitalChains(i.id);
    return {
      id: i.id,
      holders: c.holders.length,
      investments: c.investments.length,
    };
  })
  .filter((c) => c.holders > 0 && c.investments > 0)
  .sort(
    (a, b) =>
      a.holders + a.investments - b.holders - b.investments ||
      a.id.localeCompare(b.id),
  )
  .slice(0, 12);
const simpleIds = [
  ...simple.map((c) => c.id),
  ...simple.flatMap((c) =>
    atlas
      .profile(c.id)
      .sponsorships.filter((r) => r.soleHolder)
      .map((r) => r.target),
  ),
];
const unchangedSimple = simpleIds.map((id) => {
  const before = acyclicView.assetsNet(id),
    after = cycleView.assetsNet(id);
  if (serialize(before) !== serialize(after))
    throw Error("Previously supported simple net changed: " + id);
  return { id, digest: hash(before) };
});
if (
  unchangedSimple.length !== 24 ||
  hash(atlas.graph) !== expected ||
  git("rev-parse", "HEAD") !== ref ||
  git("status", "--short") !== status
)
  throw Error("Stock changed");
console.log(
  JSON.stringify(
    {
      stock: {
        ref,
        graphHash: expected,
        institutions: 2197,
        relationships: 3350,
      },
      components,
      edges,
      outcomes,
      unchangedSimple,
    },
    null,
    2,
  ),
);
