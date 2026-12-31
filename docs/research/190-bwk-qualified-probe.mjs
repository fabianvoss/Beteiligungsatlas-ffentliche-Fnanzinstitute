// Local immutable stock ec99, previous independent reviewed 6756bb3, and one named qualification.
import { atlas } from "../../../atlas-static-full-read/src/model.ts";
import { capitalShares, add, greater } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
import { capitalShares as previousShares } from "../../../atlas-190-indirect-trust-reports/src/shares.ts";
import { partitionEndpoint as previousPartition } from "../../../atlas-190-indirect-trust-reports/src/owner-partition.ts";
import { netViews as previousViews } from "../../../atlas-190-indirect-trust-reports/src/views.ts";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const serial = (v) =>
  JSON.stringify(v, (_k, v) => (typeof v === "bigint" ? v + "n" : v));
const hash = (v) => createHash("sha256").update(serial(v)).digest("hex");
const assert = (ok, message) => {
  if (!ok) throw Error(message);
};
const stock = new URL("../../../atlas-static-full-read", import.meta.url),
  digest = "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
assert(
  execFileSync("git", ["-C", stock.pathname, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim() === "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
  "stock ref",
);
assert(hash(atlas.graph) === digest, "stock digest");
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
const unallocated = [
  {
    id: "bayernlb-voeb-immobilienanalyse",
    kind: "reported-indirect",
    evidence: [
      {
        source: "bayernlb-bericht",
        location: "Konzernanhang, Anteilsbesitz · S. 519",
      },
    ],
  },
  {
    id: "svb-deka-erwerbsgesellschaft",
    kind: "reported-trust",
    evidence: [
      {
        source: "svb-jahresabschluss-2025",
        location:
          "PDF-S. 91 · Anlage 5 · Treuhänderisch gehaltene Beteiligungen",
      },
    ],
  },
  {
    id: "svb-deutsche-leasing-kg",
    kind: "reported-trust",
    evidence: [
      {
        source: "svb-jahresabschluss-2025",
        location:
          "PDF-S. 91 · Anlage 5 · Treuhänderisch gehaltene Beteiligungen",
      },
    ],
  },
];
const priorReportIds = policy.slice(1).map((p) => p.id),
  unallocatedIds = unallocated.map((p) => p.id),
  allReportIds = [...priorReportIds, ...unallocatedIds],
  qualified = "lbank-bwk";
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
const edges = new Map(connections.map((r) => [r.id, r]));
const mode = {
  partition: partitionEndpoint,
  cycles: true,
  influenceCycles: true,
  nonDivisibleAttributed: ["svbw-lbbw"],
  influenceAttributions: policy,
  reportedAggregates: priorReportIds,
  unallocatedReports: unallocated,
};
const previousSolver = previousShares(
  connections,
  atlas.profile,
  [],
  new Set(),
  { ...mode, partition: previousPartition },
);
const previous = previousViews(previousSolver.core);
const candidate = capitalShares(connections, atlas.profile, [], new Set(), {
  ...mode,
  directQualifications: [qualified],
});
const selected = netViews(candidate.core);
const flagOff = netViews(
  capitalShares(connections, atlas.profile, [], new Set(), mode).core,
);
const modes = ["assetsNet", "influenceNet"];
const earlier = Object.fromEntries(
  modes.map((k) => [
    k,
    new Map(
      readFileSync(
        new URL(
          "../../../atlas-named-full-census/" + k + ".jsonl",
          import.meta.url,
        ),
        "utf8",
      )
        .trim()
        .split("\n")
        .map((line) => {
          const r = JSON.parse(line);
          return [r.id, r];
        }),
    ),
  ]),
);
const lastFolder = new URL(
  "../../../atlas-vkb-assets-census/",
  import.meta.url,
);
const vkb = Object.fromEntries(
  modes.map((k) => [
    k,
    new Map(
      readdirSync(lastFolder)
        .filter((f) =>
          f.startsWith(k === "assetsNet" ? "assets-" : "influence-"),
        )
        .flatMap(
          (f) =>
            JSON.parse(readFileSync(new URL(f, lastFolder), "utf8")).results,
        )
        .map((r) => [r.id, r]),
    ),
  ]),
);
const currentFolder = new URL(
  "../../../atlas-unallocated-direction-census/",
  import.meta.url,
);
const old = Object.fromEntries(
  modes.map((k) => [
    k,
    new Map(
      readdirSync(currentFolder)
        .filter((f) =>
          f.startsWith(k === "assetsNet" ? "assets-" : "influence-"),
        )
        .flatMap(
          (f) =>
            JSON.parse(readFileSync(new URL(f, currentFolder), "utf8")).results[
              k
            ].results,
        )
        .map((r) => [r.id, r]),
    ),
  ]),
);
const ratio = (r) => r.numerator + "/" + r.denominator;
const band = (s) =>
  !s
    ? undefined
    : s.state === "berechnet"
      ? [ratio(s.value), ratio(s.min), ratio(s.max)]
      : s.state;
const one = { numerator: 1n, denominator: 1n };
const row = (s) => ({
  source: s.source,
  target: s.target,
  known: band(s.known),
  total: band(s.total),
  ids: s.steps.map((p) => p.id),
  qualified: s.steps
    .filter((p) => p.directQualification)
    .map((p) => ({
      id: p.id,
      proof: JSON.parse(serial(p.directQualification)),
    })),
  unknownHolders: band(s.unknownHolders),
  reasons: s.reasons ? JSON.parse(serial(s.reasons)) : undefined,
});
function oldHash(k, id) {
  const p = old[k].get(id),
    q = vkb[k].get(id);
  return p.status === "changed"
    ? p.hash
    : q.status === "changed"
      ? q.hash
      : earlier[k].get(id).netHash;
}
function result(k, id, off = false) {
  const prev = old[k].get(id);
  const had = prev.status !== "unsupported";
  try {
    const n = (off ? flagOff : selected)[k](id);
    if (off) {
      assert(
        had && hash(n) === oldHash(k, id),
        "flag-off changed " + k + " " + id,
      );
      return { id, status: "same" };
    }
    for (const s of [...n.stakes, ...(n.skippedInfluenceAttributions ?? [])]) {
      for (const p of s.steps) {
        const e = edges.get(p.id);
        assert(
          e && e.source === p.from && e.target === p.to,
          "source path not proved " + p.id,
        );
        if (k === "assetsNet")
          assert(
            !allReportIds.includes(p.id),
            "reported group was projected " + p.id,
          );
        if (k === "influenceNet" && unallocatedIds.includes(p.id))
          assert(
            p.unallocatedReport === p.id &&
              p.share?.state === "offen" &&
              n.reportedAggregates?.some((b) => b.id === p.id),
            "unallocated vote or missing context " + id + " " + p.id,
          );
        if (p.id === qualified)
          assert(
            p.directQualification?.id === qualified &&
              serial(p.directQualification.originalQuoteEvidence) ===
                serial(edges.get(qualified).quote.evidence) &&
              ratio(p.directQualification.share.value) === "1/10",
            "missing direct qualification " + id,
          );
        else assert(!p.directQualification, "unrelated qualification " + p.id);
      }
      for (const key of [
        "known",
        "total",
        "unknownHolders",
        "unknownHolderFactor",
      ]) {
        const v = s[key];
        if (v?.state === "berechnet")
          assert(
            !greater(v.min, v.value) &&
              !greater(v.value, v.max) &&
              v.min.numerator >= 0n,
            "invalid band " + id,
          );
      }
      if (k === "assetsNet")
        for (const p of s.possibleReportedOverlap ?? [])
          assert(
            n.reportedAggregates?.some((b) => b.id === p),
            "missing overlap context " + id + " " + p,
          );
    }
    const owners = n.stakes.filter(
      (s) =>
        s.target === id &&
        s.known.state === "berechnet" &&
        !s.nonAdditiveWithGroups?.length,
    );
    assert(
      !greater(add(owners.map((s) => s.known.min)), one),
      "owner minima exceed whole " + id,
    );
    if (had && hash(n) === oldHash(k, id)) return { id, status: "same" };
    const changedRows = [];
    if (had) {
      const b = previous[k](id);
      assert(hash(b) === oldHash(k, id), "prior net mismatch " + k + " " + id);
      const before = new Map(
          b.stakes.map((s) => [s.source + "→" + s.target, row(s)]),
        ),
        after = new Map(
          n.stakes.map((s) => [s.source + "→" + s.target, row(s)]),
        );
      for (const [key, p] of before) {
        const a = after.get(key);
        if (!a || serial(a) !== serial(p)) {
          assert(
            key.endsWith("→bwk") &&
              [p, a].some((r) => r?.ids.includes(qualified)),
            "Unrelated row changed " + k + " " + id + " " + key,
          );
          changedRows.push({ key, before: p, after: a });
        }
      }
      for (const [key, a] of after)
        if (!before.has(key)) {
          assert(
            key.endsWith("→bwk") && a.ids.includes(qualified),
            "Unrelated new row " + k + " " + id + " " + key,
          );
          changedRows.push({ key, after: a });
        }
      const beforeOwners = b.stakes.filter(
        (s) =>
          s.target === id &&
          s.known.state === "berechnet" &&
          !s.nonAdditiveWithGroups?.length,
      );
      const sums = (s) =>
        ["value", "min", "max"].map((key) =>
          ratio(add(s.map((x) => x.known[key]))),
        );
      assert(
        serial(sums(beforeOwners)) === serial(sums(owners)),
        "unrelated owner sum change " + k + " " + id,
      );
    }
    return {
      id,
      status: "changed",
      previous: had ? "supported" : "unsupported",
      hash: hash(n),
      changedRows,
      owners: owners.map(row),
      holdings: n.stakes
        .filter((s) => s.source === id && s.target === "bwk")
        .map(row),
      knownOwnerSum: ["value", "min", "max"].map((key) =>
        ratio(add(owners.map((s) => s.known[key]))),
      ),
    };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    assert(
      !had && off,
      "unsupported active case " + k + " " + id + " " + e.message,
    );
    assert(e.message === prev.reason, "prior guard changed " + id);
    return {
      id,
      status: "unsupported",
      reason: e.message,
      previous: prev.reason,
    };
  }
}
const [kind = "affected", start = "0", count = "10000"] = process.argv.slice(2);
const results = {};
for (const k of kind === "affected"
  ? modes
  : [kind.includes("influence") ? "influenceNet" : "assetsNet"]) {
  let ids =
    kind === "affected"
      ? ["bw", "lbank", "bwk", "lbbw", "landesbeteiligungen-bw", "vkb", "svb"]
      : atlas.graph.institutions.map((i) => i.id);
  ids = ids.slice(Number(start), Number(start) + Number(count));
  const a = ids.map((id) => result(k, id, kind.startsWith("off-")));
  results[k] = {
    count: a.length,
    counts: Object.fromEntries(
      ["same", "changed", "unsupported"].map((s) => [
        s,
        a.filter((r) => r.status === s).length,
      ]),
    ),
    results: a,
  };
}
let pathProof;
if (kind === "affected") {
  const calc = (solver, source) => {
    const a = solver.capitalShare(source, "bwk");
    return {
      known: band(a.known),
      total: band(a.total),
      paths: a.paths.map((p) => ({
        ids: p.steps.map((s) => s.id),
        combined: p.steps.flatMap((s) => (s.combined ? [s.id] : [])),
        counted: p.counted,
        contained: p.contained,
        share: band(p.share),
        qualified: p.steps.flatMap((s) =>
          s.directQualification ? [s.directQualification] : [],
        ),
      })),
      open: a.open,
    };
  };
  pathProof = ["bw", "lbank", "lbbw", "landesbeteiligungen-bw"].map(
    (source) => ({
      source,
      before: calc(previousSolver, source),
      after: calc(candidate, source),
    }),
  );
  assert(
    pathProof[0].after.known[0] === "722920723473/3483912867650" &&
      pathProof[0].after.total === "offen",
    "BW exact independent forecast",
  );
  assert(
    pathProof[1].after.known[0] === "74938276553/696782573530" &&
      pathProof[1].after.total[0] === "74938276553/696782573530",
    "L-Bank exact independent forecast",
  );
  assert(
    pathProof[2].after.known[0] === "2/5" &&
      serial(pathProof[2].before) === serial(pathProof[2].after),
    "LBBW unchanged",
  );
  assert(
    serial(pathProof[3].before) === serial(pathProof[3].after),
    "Landesbeteiligungen unchanged",
  );
  assert(
    pathProof[0].after.paths.filter((p) => p.counted).length === 4 &&
      pathProof[0].after.paths.some(
        (p) =>
          p.ids.includes("bw-landesbeteiligungen-bw") && p.share === "offen",
      ),
    "BW open unproved route",
  );
  const q = atlas.relationship(qualified);
  assert(
    q.combined?.value === "ungeklärt" &&
      q.bp === 1000 &&
      q.quotePrecision === 1 &&
      q.cents === null,
    "source changed",
  );
}
assert(hash(atlas.graph) === digest, "stock graph mutated");
console.log(serial({ kind, results, pathProof }));
