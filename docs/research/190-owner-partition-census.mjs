// Read-only diagnostic: node docs/research/190-owner-partition-census.mjs ../atlas-static-full-read
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  ownerPartition,
  partitionEndpoint,
} from "../../src/owner-partition.ts";
const stock = resolve(process.argv[2] ?? "");
const git = (...args) =>
  execFileSync("git", ["-C", stock, ...args], { encoding: "utf8" }).trim();
const commit = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560";
if (git("rev-parse", "HEAD") !== commit)
  throw Error("Immutable stock ref mismatch");
const status = git("status", "--short");
const { atlas } = await import(
  pathToFileURL(resolve(stock, "src/model.ts")).href
);
const { capitalShares, add } = await import(
  pathToFileURL(resolve(stock, "src/shares.ts")).href
);
const expected =
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
const digest = () =>
  createHash("sha256")
    .update(
      JSON.stringify(atlas.graph, (_, value) =>
        typeof value === "bigint" ? value + "n" : value,
      ),
    )
    .digest("hex");
if (
  digest() !== expected ||
  atlas.graph.institutions.length !== 2197 ||
  atlas.graph.relationships.length !== 3350
)
  throw Error("Immutable graph mismatch " + digest());
const connections = [
  ...new Map(
    [
      ...atlas.graph.relationships.map((r) => atlas.relationship(r.id)),
      ...atlas.graph.institutions.flatMap(
        (i) => atlas.profile(i.id).stakes.rows,
      ),
    ].map((r) => [r.id, r]),
  ).values(),
];
const { core } = capitalShares(connections, atlas.profile);
const counts = {
  all: 0,
  noKnown: 0,
  full: 0,
  partial: 0,
  unresolved: 0,
  capitalBasis: 0,
  ordinarySoleBasis: 0,
  combinedExcluded: 0,
  conflictOrOpen: 0,
};
const byBasis = {},
  unresolved = [];
const firstPass = { noKnown: 0, full: 0, partial: 0, unresolved: 0 };
const deviations = [];
const capital = [];
const ratio = (r) => `${r.numerator}/${r.denominator}`;
const category = (out) =>
  out.status !== "partitioned"
    ? "unresolved"
    : !out.forward.length
      ? "noKnown"
      : !out.terminal
        ? "full"
        : "partial";
const start = performance.now();
for (const i of atlas.graph.institutions.filter((i) => i.kind === "Verband")) {
  const p = atlas.profile(i.id);
  const rows = p.stakes.rows.map((r) => {
    const s = core.step(r);
    if (s.combined) counts.combinedExcluded++;
    if (s.reason) counts.conflictOrOpen++;
    return {
      id: r.id,
      proven: s.reason === null && !s.combined,
      share: s.share,
    };
  });
  counts.all++;
  byBasis[p.stakes.basis] = (byBasis[p.stakes.basis] ?? 0) + 1;
  if (p.stakes.basis === "Kapitalquote") counts.capitalBasis++;
  if (p.stakes.basis === "Alleinige Trägerschaft" && p.stakes.rows.length)
    counts.ordinarySoleBasis++;
  // Deliberately conservative temporary adapter: complete from association only.
  const old = ownerPartition({
    kind: "Verband",
    complete: p.association?.complete ?? false,
    rows,
  });
  firstPass[category(old)]++;
  const measured = new Map(rows.map((r) => [r.id, r]));
  const out = partitionEndpoint(p, (r) => measured.get(r.id));
  if (out.status === "partitioned") {
    const sums = Object.fromEntries(
      ["value", "min", "max"].map((k) => [
        k,
        ratio(add(out.forward.map((r) => r.share[k]))),
      ]),
    );
    const rec = {
      id: i.id,
      type: i.type ?? null,
      basis: p.stakes.basis,
      structure: p.structure.status,
      associationComplete: p.association?.complete ?? null,
      quoteTotal: p.structure.quoteTotal,
      amountComplete: p.structure.complete,
      rows: rows.length,
      forward: out.forward.length,
      terminal: out.terminal?.kind ?? null,
      sums,
    };
    if (p.stakes.basis === "Kapitalquote") capital.push(rec);
    if (!out.terminal && sums.value !== "1/1") deviations.push(rec);
  }
  if (out.status === "unresolved-rounding") {
    counts.unresolved++;
    unresolved.push(i.id);
    continue;
  }
  if (!out.forward.length) counts.noKnown++;
  else if (!out.terminal) counts.full++;
  else counts.partial++;
}
console.log(
  JSON.stringify({
    digest: digest(),
    counts,
    byBasis,
    unresolved,
    firstPass,
    deviations,
    capital,
    localPartitionMs: performance.now() - start,
  }),
);
if (
  digest() !== expected ||
  git("rev-parse", "HEAD") !== commit ||
  git("status", "--short") !== status
)
  throw Error("Stock changed");

if (
  counts.all !== 201 ||
  counts.noKnown !== 90 ||
  counts.full !== 99 ||
  counts.partial !== 12 ||
  counts.unresolved !== 0 ||
  deviations.length !== 4 ||
  !deviations.every((d) => d.type === "Sparkassenzweckverband") ||
  capital.find((c) => c.id === "sgvsh")?.terminal !== null
)
  throw Error("Immutable local allocation result changed");
