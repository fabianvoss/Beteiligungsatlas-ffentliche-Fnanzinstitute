// Local immutable stock; base e14630b (VKB reported assets), candidate staged approach.
import { atlas } from "../../../atlas-static-full-read/src/model.ts";
import { capitalShares, add, greater } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
import { capitalShares as previousShares } from "../../../atlas-190-vkb-assets/src/shares.ts";
import { partitionEndpoint as previousPartition } from "../../../atlas-190-vkb-assets/src/owner-partition.ts";
import { netViews as previousViews } from "../../../atlas-190-vkb-assets/src/views.ts";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const serial = (v) =>
  JSON.stringify(v, (_k, v) => (typeof v === "bigint" ? v + "n" : v));
const hash = (v) => createHash("sha256").update(serial(v)).digest("hex");
const assert = (ok, message) => {
  if (!ok) throw Error(message);
};
const stock = new URL("../../../atlas-static-full-read", import.meta.url);
assert(
  execFileSync("git", ["-C", stock.pathname, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim() === "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
  "stock ref",
);
assert(
  hash(atlas.graph) ===
    "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe",
  "stock digest",
);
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
  newReportIds = unallocated.map((p) => p.id),
  allReportIds = [...priorReportIds, ...newReportIds];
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
};
const previous = previousViews(
  previousShares(connections, atlas.profile, [], new Set(), {
    ...mode,
    partition: previousPartition,
  }).core,
);
const selected = netViews(
  capitalShares(connections, atlas.profile, [], new Set(), {
    ...mode,
    unallocatedReports: unallocated,
  }).core,
);
const flagOff = netViews(
  capitalShares(connections, atlas.profile, [], new Set(), mode).core,
);
const earlier = Object.fromEntries(
  ["assetsNet", "influenceNet"].map((k) => [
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
const old = Object.fromEntries(
  ["assetsNet", "influenceNet"].map((k) => [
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
  unallocated: s.steps
    .filter((p) => p.unallocatedReport)
    .map((p) => p.unallocatedReport),
  possibleReportedOverlap: s.possibleReportedOverlap,
  unknownHolders: band(s.unknownHolders),
  reasons: s.reasons ? JSON.parse(serial(s.reasons)) : undefined,
});
function oldHash(k, id) {
  const p = old[k].get(id);
  return p.status === "same" ? earlier[k].get(id).netHash : p.hash;
}
function result(k, id, off = false) {
  const prev = old[k].get(id);
  const oldSupported = prev.status !== "unsupported";
  try {
    const n = (off ? flagOff : selected)[k](id);
    if (off) {
      assert(
        oldSupported && hash(n) === oldHash(k, id),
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
        if (k === "influenceNet" && newReportIds.includes(p.id))
          assert(
            p.unallocatedReport === p.id &&
              p.share?.state === "offen" &&
              n.reportedAggregates?.some((b) => b.id === p.id),
            "unallocated vote or missing context " + id + " " + p.id,
          );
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
    if (oldSupported && hash(n) === oldHash(k, id))
      return { id, status: "same" };
    const changedRows = [];
    if (oldSupported) {
      const b = previous[k](id);
      assert(
        hash(b) === oldHash(k, id),
        "previous net mismatch " + k + " " + id,
      );
      const before = new Map(
          b.stakes.map((s) => [s.source + "→" + s.target, row(s)]),
        ),
        after = new Map(
          n.stakes.map((s) => [s.source + "→" + s.target, row(s)]),
        );
      for (const [key, p] of before) {
        const a = after.get(key);
        if (
          !a ||
          serial([a.known, a.total, a.ids, a.unknownHolders]) !==
            serial([p.known, p.total, p.ids, p.unknownHolders])
        ) {
          assert(
            p.ids.some((id) => newReportIds.includes(id)) ||
              a?.unallocated?.length ||
              (a?.possibleReportedOverlap?.some((id) =>
                newReportIds.includes(id),
              ) &&
                serial([a.known, a.ids, a.unknownHolders]) ===
                  serial([p.known, p.ids, p.unknownHolders])),
            "Unrelated row changed " + k + " " + id + " " + key,
          );
          changedRows.push({ key, before: p, after: a });
        }
      }
      for (const [key, a] of after)
        if (!before.has(key)) {
          assert(
            a.unallocated?.length ||
              a.possibleReportedOverlap?.some((id) =>
                newReportIds.includes(id),
              ),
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
      if (serial(sums(beforeOwners)) !== serial(sums(owners)))
        assert(
          changedRows.some(
            (c) =>
              c.before?.target === id &&
              c.before.ids.some((id) => newReportIds.includes(id)),
          ),
          "unrelated owner sum change " + k + " " + id,
        );
    }
    return {
      id,
      status: "changed",
      previous: oldSupported ? "supported" : "unsupported",
      hash: hash(n),
      changedRows,
      blocks: n.reportedAggregates?.map((b) => ({
        ...b,
        reported: band(b.reported),
        economicOwn: band(b.economicOwn),
      })),
      owners: owners.map(row),
      holdings: n.stakes
        .filter(
          (s) =>
            s.source === id &&
            (s.possibleReportedOverlap?.some((id) =>
              newReportIds.includes(id),
            ) ||
              s.steps.some((p) => newReportIds.includes(p.id))),
        )
        .map(row),
      knownOwnerSum: ["value", "min", "max"].map((key) =>
        ratio(add(owners.map((s) => s.known[key]))),
      ),
    };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    assert(!oldSupported, "newly blocked " + k + " " + id + " " + e.message);
    return {
      id,
      status: "unsupported",
      reason: e.message,
      previous: prev.reason,
    };
  }
}
const [kind = "affected", start = "0", count = "10000"] = process.argv.slice(2);
const modes =
  kind === "affected"
    ? ["assetsNet", "influenceNet"]
    : [kind.includes("influence") ? "influenceNet" : "assetsNet"];
const results = {};
for (const k of modes) {
  let ids =
    kind === "affected"
      ? [
          ...new Set(
            [...old[k].values()]
              .filter((r) => r.status === "unsupported")
              .map((r) => r.id)
              .concat([
                "svb",
                "bayernlb",
                "bayernlb-holding",
                "by",
                "deka-erwerbsgesellschaft",
                "deutsche-leasing-kg",
                "siz",
                "voeb-immobilienanalyse",
                "lbbw",
                "vkb",
                "consal",
              ]),
          ),
        ]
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
console.log(serial({ kind, results }));
