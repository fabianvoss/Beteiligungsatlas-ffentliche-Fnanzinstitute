// Immutable source ec99 and prior 9c98 census; no stock/model changes.
import { atlas } from "../../../atlas-static-full-read/src/model.ts";
import { capitalShares, add, greater } from "../../src/shares.ts";
import { partitionEndpoint } from "../../src/owner-partition.ts";
import { netViews } from "../../src/views.ts";
import { readFileSync } from "node:fs";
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
const reports = policy.slice(1).map((p) => p.id);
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
};
const selected = netViews(
  capitalShares(connections, atlas.profile, [], new Set(), {
    ...mode,
    reportedAggregates: reports,
  }).core,
);
const old = Object.fromEntries(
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
const diagnoses = JSON.parse(
  readFileSync(
    new URL(
      "../../../atlas-named-full-census/assets-diagnostic-groups.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const affected = diagnoses
  .filter((x) => reports.some((id) => x.reason.includes(id)))
  .flatMap((x) => x.ids);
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
  possibleReportedOverlap: s.possibleReportedOverlap,
  unknownHolders: band(s.unknownHolders),
});
function result(k, id) {
  const previous = old[k].get(id);
  try {
    const n = selected[k](id);
    if (k === "influenceNet") {
      assert(
        previous.status === "supported" && hash(n) === previous.netHash,
        "influence changed " + id,
      );
      return { id, status: "same" };
    }
    for (const s of n.stakes) {
      for (const p of s.steps) {
        const e = edges.get(p.id);
        assert(
          e && e.source === p.from && e.target === p.to,
          "source path not proved " + p.id,
        );
        assert(!reports.includes(p.id), "reported group was projected " + p.id);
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
      for (const p of s.possibleReportedOverlap ?? [])
        assert(
          n.reportedAggregates?.some((b) => b.id === p),
          "missing overlap context " + id + " " + p,
        );
    }
    const owners = n.stakes.filter(
      (s) => s.target === id && s.known.state === "berechnet",
    );
    assert(
      !greater(add(owners.map((s) => s.known.min)), one),
      "owner minima exceed whole " + id,
    );
    if (previous.status === "supported" && hash(n) === previous.netHash)
      return { id, status: "same" };
    const changedRows = [];
    if (previous.status === "supported") {
      const before = new Map(
        previous.rows.map((r) => [r.source + "→" + r.target, r]),
      );
      const after = new Map(
        n.stakes.map((s) => [s.source + "→" + s.target, row(s)]),
      );
      for (const [key, b] of before) {
        const a = after.get(key);
        if (
          !a ||
          serial([a.known, a.total, a.ids, a.unknownHolders]) !==
            serial([b.known, b.total, b.steps, b.unknownHolders])
        ) {
          assert(
            b.steps.some((id) => reports.includes(id)) ||
              (!!a?.possibleReportedOverlap?.length &&
                serial([a.known, a.ids, a.unknownHolders]) ===
                  serial([b.known, b.steps, b.unknownHolders])),
            "Unrelated economic row changed " + id + " " + key,
          );
          changedRows.push({
            key,
            before: { known: b.known, total: b.total, ids: b.steps },
            after: a,
          });
        }
      }
      for (const [key, a] of after)
        if (!before.has(key)) {
          assert(
            a.possibleReportedOverlap?.length,
            "Unrelated new economic row " + id + " " + key,
          );
          changedRows.push({ key, after: a });
        }
    }
    return {
      id,
      status: "changed",
      previous: previous.status,
      reason: previous.reason,
      hash: hash(n),
      changedRows,
      previousKnownOwnerSum: previous.knownDisjoint?.value,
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
            (s.possibleReportedOverlap?.length ||
              ["consal", "vkb-pensionskasse"].includes(s.target)),
        )
        .map(row),
      knownOwnerSum: ratio(add(owners.map((s) => s.known.value))),
    };
  } catch (e) {
    if (!String(e.message).startsWith("#190:")) throw e;
    assert(
      previous.status === "unsupported",
      "newly blocked " + id + " " + e.message,
    );
    return {
      id,
      status: "unsupported",
      reason: e.message,
      previous: previous.reason,
    };
  }
}
const [kind = "affected", start = "0", count = "10000"] = process.argv.slice(2);
let ids =
  kind === "affected"
    ? [
        ...new Set([
          ...affected,
          "vkb",
          "vbg",
          "lbbw",
          "svbw",
          "sv-sachsen-allgemeine",
          "beteiligungsgesellschaft-sparkassen-sachsen",
        ]),
      ]
    : atlas.graph.institutions.map((i) => i.id);
ids = ids.slice(Number(start), Number(start) + Number(count));
const k = kind === "influence" ? "influenceNet" : "assetsNet";
const results = ids.map((id) => result(k, id));
console.log(
  serial({
    kind,
    affected: affected.length,
    count: results.length,
    counts: Object.fromEntries(
      ["same", "changed", "unsupported"].map((s) => [
        s,
        results.filter((r) => r.status === s).length,
      ]),
    ),
    results,
  }),
);
