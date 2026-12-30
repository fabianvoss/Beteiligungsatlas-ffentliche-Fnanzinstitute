// Read-only: node docs/research/190-association-treuhand-probe.mjs <immutable ec99 checkout>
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
const ref = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560";
const status = git("status", "--short");
if (
  git("rev-parse", "HEAD") !== ref ||
  git("status", "--short", "--untracked-files=no")
)
  throw Error("Stock changed");
const { atlas } = await import(
  pathToFileURL(resolve(stock, "src/model.ts")).href
);
const serialize = (v) =>
  JSON.stringify(v, (_, v) => (typeof v === "bigint" ? v + "n" : v));
const digest = () =>
  createHash("sha256").update(serialize(atlas.graph)).digest("hex");
const expected =
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
if (
  digest() !== expected ||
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
const core = capitalShares(conns, atlas.profile, [], new Set(), {
  partition: partitionEndpoint,
}).core;
const views = netViews(core),
  byId = new Map(conns.map((r) => [r.id, r]));
const trust = core.trustees.map((r) => ({
  id: r.id,
  source: r.source,
  target: r.target,
  principalRows: atlas.profile(r.source).stakes.rows.map((r) => r.id),
  trusteeRows: atlas.profile(r.target).stakes.rows.map((r) => r.id),
  immediate: core.below(r.target),
}));
const ids = [
  ...new Set(trust.flatMap((r) => [r.source, r.target, ...r.immediate])),
];
const ratio = (r) => r.numerator + "/" + r.denominator;
const band = (s) =>
  s.state === "berechnet"
    ? [ratio(s.value), ratio(s.min), ratio(s.max)]
    : s.state;
const rows = (net) =>
  net.stakes.map((s) => ({
    source: s.source,
    target: s.target,
    known: band(s.known),
    total: band(s.total),
    via: s.via,
    steps: s.steps.map((s) => s.id),
  }));
const results = [];
for (const id of ids) {
  const old = atlas.assetsNet(id);
  try {
    const net = views.assetsNet(id);
    for (const s of net.stakes)
      for (const step of s.steps) {
        const rel = byId.get(step.id);
        if (!rel || rel.source !== step.from || rel.target !== step.to)
          throw Error("Unproved step " + step.id);
      }
    results.push({
      id,
      old: rows(old),
      current: rows(net),
      supported: net.supported,
    });
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    results.push({
      id,
      unsupported: e.message,
      oldTrust: rows(old).filter((s) => s.via.length),
    });
  }
}
if (
  digest() !== expected ||
  git("rev-parse", "HEAD") !== ref ||
  git("status", "--short") !== status
)
  throw Error("Stock changed");
const accepted = results.filter((r) => !r.unsupported);
if (
  trust.length !== 5 ||
  results.length !== 10 ||
  accepted.length !== 2 ||
  !accepted.every(
    (r) =>
      ["mv", "lfi-mv"].includes(r.id) &&
      r.old.length === 0 &&
      r.current.length === 0,
  )
)
  throw Error("Trust probe changed");
console.log(serialize({ ref, digest: digest(), trust, results }));
