// Read-only: node docs/research/190-association-influence-probe.mjs <immutable ec99 checkout>
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { capitalShares } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
import { readFileSync } from "node:fs";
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
const views = netViews(core);
const prior = JSON.parse(
  readFileSync(
    new URL("./190-association-endpoints-results.json", import.meta.url),
    "utf8",
  ),
);
const ids = [
  ...new Set([
    "hsgv",
    "haspa",
    "sparkasse-bremen",
    "nordlb",
    "helaba",
    "lbbw",
    ...prior.selected.map((i) => i.id),
    ...prior.targets.map((i) => i.id),
  ]),
];
const byId = new Map(conns.map((r) => [r.id, r]));
const results = [];
const ratio = (r) => r.numerator + "/" + r.denominator;
const band = (s) =>
  !s
    ? undefined
    : s.state === "berechnet"
      ? [ratio(s.value), ratio(s.min), ratio(s.max)]
      : s.state;

for (const id of ids) {
  const old = atlas.influenceNet(id);
  try {
    const net = views.influenceNet(id);
    const owners = net.stakes.filter((s) => s.target === id);
    if (
      atlas.profile(id).kind === "Verband" &&
      owners.some((s) => s.known.state !== "berechnet")
    )
      throw Error("Unknown association owner shown");
    const min = owners.reduce(
      (sum, s) =>
        s.known.state === "berechnet"
          ? sum +
            Number(s.known.min.numerator) / Number(s.known.min.denominator)
          : sum,
      0,
    );
    if (min > 1 + 1e-9) throw Error("Owners exceed whole " + id);
    for (const s of net.stakes)
      for (const step of s.steps) {
        const rel = byId.get(step.id);
        if (!rel || rel.source !== step.from || rel.target !== step.to)
          throw Error("Unproved step " + step.id);
      }
    const row = (s) => ({
      source: s.source,
      target: s.target,
      known: band(s.known),
      total: band(s.total),
      steps: s.steps.map((s) => s.id),
      reasons: s.reasons && {
        held: s.reasons.held.map((r) => [r.at, band(r.share)]),
        counted: s.reasons.counted.map((r) => [r.holder, band(r.share)]),
        blocked: s.reasons.blocked.map((r) => [
          r.at,
          band(r.share),
          r.noVotingMajority,
        ]),
        openOver: s.reasons.openOver,
      },
    });
    results.push({
      id,
      oldOwners: old.stakes.filter((s) => s.target === id).map(row),
      owners: owners.map(row),
      unknownOwners: band(net.unknownOwners),
      holdings: net.stakes.filter((s) => s.source === id).map(row),
    });
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    results.push({ id, unsupported: e.message });
  }
}
if (
  digest() !== expected ||
  git("rev-parse", "HEAD") !== ref ||
  git("status", "--short") !== status
)
  throw Error("Stock changed");
const hsgvDirect = atlas.profile("hsgv").stakes.rows.map((r) => ({
  id: r.id,
  source: r.source,
  share: core.step(r).share,
}));
if (!hsgvDirect.some((r) => r.source === "haspa" && r.share.bp === 7487))
  throw Error("HSGV majority changed");
if (
  results.filter((r) => !r.unsupported).length !== 24 ||
  results.length !== 37
)
  throw Error("Probe acceptance changed");
console.log(serialize({ ref, digest: digest(), hsgvDirect, results }));
