import { createHash } from "node:crypto";
import { atlas } from "../src/model.ts";
import { pathToFileURL } from "node:url";
import { associationWayRisks } from "./association-way-risks.ts";
type View = "direct" | "influence" | "assets";
type Calculated = Exclude<View, "direct">;
type Step = { id: string; from: string; to: string };
type Route = {
  focus: string;
  view: Calculated;
  source: string;
  target: string;
  steps: Step[];
  members: string[];
  branching: number;
  depth: number;
};
export const expectedStock =
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
export const graphDigest = () =>
  createHash("sha256")
    .update(
      JSON.stringify(atlas.graph, (_, v) =>
        typeof v === "bigint" ? v + "n" : v,
      ),
    )
    .digest("hex");
export function representativeManifest() {
  const graph = atlas.graph;
  const digest = graphDigest();
  const exact = digest === expectedStock;
  const ids = graph.institutions.map((i) => i.id);
  const byId = new Set(ids);

  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const routeKey = (r: Pick<Route, "focus" | "view" | "source" | "target">) =>
    [r.view, r.focus, r.source, r.target].join("/");
  const routes: Route[] = [];
  const nets: {
    focus: string;
    view: View;
    relationships: number;
    members: number;
    lineIds: string[];
    memberIds: string[];
  }[] = [];
  const mkRoute = (
    focus: string,
    view: Calculated,
    source: string,
    target: string,
    steps: Step[],
  ): Route => {
    const distinct = new Set(steps.flatMap((s) => [s.from, s.to]));
    if (
      !distinct.has(source) ||
      !distinct.has(target) ||
      !distinct.has(focus) ||
      steps.some(
        (s) =>
          !atlas.relationship(s.id) || !byId.has(s.from) || !byId.has(s.to),
      )
    )
      throw Error(
        "Invalid route " +
          JSON.stringify({ focus, view, source, target, steps }, (_, v) =>
            typeof v === "bigint" ? v + "n" : v,
          ),
      );
    const fanout = new Map<string, number>(),
      fanin = new Map<string, number>();
    for (const s of steps) {
      const relationship = atlas.relationship(s.id);
      if (relationship.source !== s.from || relationship.target !== s.to)
        throw Error("Wrong relationship direction " + s.id);
      fanout.set(s.from, (fanout.get(s.from) ?? 0) + 1);
      fanin.set(s.to, (fanin.get(s.to) ?? 0) + 1);
    }
    // The length of a shortest actual directed source-target path, not number of parallel edges.
    let level = [source];
    const seen = new Set(level);
    let depth = 0;
    while (level.length && !level.includes(target)) {
      level = [
        ...new Set(
          steps
            .filter((s) => level.includes(s.from) && !seen.has(s.to))
            .map((s) => s.to),
        ),
      ];
      for (const id of level) seen.add(id);
      depth++;
    }
    if (!level.includes(target))
      throw Error(
        "Unreachable target " + routeKey({ focus, view, source, target }),
      );
    return {
      focus,
      view,
      source,
      target,
      steps: steps.map(({ id, from, to }) => ({ id, from, to })),
      members: [...distinct].sort(cmp),
      branching: Math.max(...fanout.values(), ...fanin.values()),
      depth,
    };
  };
  for (const focus of ids) {
    const direct = graph.relationships.filter(
      (r) => r.source === focus || r.target === focus,
    );
    const directMembers = [
      ...new Set([focus, ...direct.flatMap((r) => [r.source, r.target])]),
    ].sort(cmp);
    nets.push({
      focus,
      view: "direct",
      relationships: direct.length,
      members: directMembers.length,
      lineIds: direct.map((r) => r.id).sort(cmp),
      memberIds: directMembers,
    });
    const assets = atlas.assetsNet(focus),
      influence = atlas.influenceNet(focus);
    if (!assets.differs && !influence.differs) continue;
    for (const view of ["assets", "influence"] as const) {
      const net = view === "assets" ? assets : influence;
      const lines = [...net.stakes, ...net.supported].filter(
        (r) => r.source === focus || r.target === focus,
      );
      const memberIds = [
        ...new Set([focus, ...lines.flatMap((r) => [r.source, r.target])]),
      ].sort(cmp);
      nets.push({
        focus,
        view,
        relationships: lines.length,
        members: memberIds.length,
        lineIds: lines
          .map((r) => "total " + r.source + " " + r.target)
          .sort(cmp),
        memberIds,
      });
      for (const s of net.stakes)
        routes.push(mkRoute(focus, view, s.source, s.target, s.steps));
      for (const s of net.supported)
        if (s.open)
          routes.push(
            mkRoute(focus, view, s.source, s.target, [
              { id: s.id, from: s.source, to: s.target },
            ]),
          );
    }
  }
  const selected = new Map<string, Route & { reasons: string[] }>();
  const missing: string[] = [];
  function choose(r: Route, reason: string) {
    const k = routeKey(r);
    const old = selected.get(k);
    if (old) {
      old.reasons.push(reason);
    } else selected.set(k, { ...r, reasons: [reason] });
  }
  function mandatory(
    view: Calculated,
    focus: string,
    source: string,
    target: string,
    reason: string,
  ) {
    const key = routeKey({ focus, view, source, target });
    const found = routes.filter((r) => routeKey(r) === key);
    if (found.length > 1) throw Error("Ambiguous required route " + key);
    if (found.length !== 1) {
      missing.push(key + " (0) " + reason);
      return;
    }
    choose(found[0], reason);
  }
  const m = (view: Calculated, focus: string, target: string, reason: string) =>
    mandatory(view, focus, focus, target, reason);
  const associationRoute = (risk: keyof typeof associationWayRisks) => {
    const { original, active, reason } = associationWayRisks[risk];
    const [focus, target] = atlas.associationEndpoints ? active : original;
    m("assets", focus, target, reason);
  };
  m(
    "influence",
    "svb",
    "bgg-bayern",
    "native Mobil job 163213496844 missing/edge/rim",
  );
  m("influence", "by", "bgg-bayern", "historical #159 route layout");
  m(
    "influence",
    "lbbw",
    "mbg-baden-wuerttemberg",
    "historical #159 route layout",
  );
  for (const t of [
    "oev-online-dienste",
    "sparkassen-pensionskasse",
    "sparkassen-pensionsfonds",
  ])
    m("assets", "sparkasse-vorderpfalz", t, "native Desktop job 163232439077");
  for (const t of [
    "oev-online-dienste",
    "deutsche-rueck",
    "s-markt-mehrwert",
    "s-markt-mehrwert-geschaeftsfuehrung",
    "da-shared-service",
    "cyco-cyber-competence",
    "reha-assist",
  ])
    m(
      "assets",
      "zv-sparkasse-vorderpfalz",
      t,
      "native Desktop job 163232439077",
    );
  m(
    "assets",
    "landkreis-germersheim",
    "union-reiseversicherung",
    "near name native job 163244194359",
  );
  m(
    "assets",
    "landkreis-germersheim",
    "oev-online-dienste",
    "actual 1917ms extreme native job 163237729006",
  );
  m(
    "assets",
    "landkreis-germersheim",
    "assistance-partner-verwaltung",
    "actual 1577ms native pilot",
  );
  m(
    "assets",
    "stadt-landstuhl",
    "sparkassen-pensionskasse",
    "historical 1800ms extreme #159",
  );
  m("assets", "nw", "nrw-bank", "ordinary direct path");
  m("assets", "nw", "ilb", "ordinary multistep path");
  mandatory(
    "assets",
    "nordlb",
    "sparkassenstuetzungsfonds",
    "nordlb",
    "trust path",
  );
  associationRoute("branched");
  m(
    "assets",
    "kreissparkasse-freudenstadt",
    "mbg-baden-wuerttemberg",
    "dense actual path",
  );
  associationRoute("dissolve");
  m("assets", "ni", "nordlb", "historical dissolve");
  // Actual native failures, not replaceable by changing metric winners.
  associationRoute("dense");
  m(
    "assets",
    "landkreis-mayen-koblenz",
    "assistance-partner-verwaltung",
    "native baseline 52789848362 (Mobil, iPhone)",
  );
  m(
    "assets",
    "landkreis-mayen-koblenz",
    "oev-online-dienste",
    "native baseline 52789848362 (Desktop, Mobil, iPhone)",
  );
  // A later actual failure was a metric winner only until the stock grew.
  // Keep the sealed historical manifest unchanged, not the later regression.
  if (!exact)
    m(
      "assets",
      "landkreis-mayen-koblenz",
      "sparkassen-pensionskasse",
      "native insurer candidate 53070199838 (Desktop, Mobil, iPhone)",
    );
  for (const view of ["influence", "assets"] as const) {
    const pool = routes.filter((r) => r.view === view);
    for (const [name, metric] of [
      ["maximum-members", (r: Route) => r.members.length],
      ["maximum-edges", (r: Route) => r.steps.length],
      ["maximum-branch", (r: Route) => r.branching],
      ["maximum-depth", (r: Route) => r.depth],
    ] as const) {
      const r = [...pool].sort(
        (a, b) => metric(b) - metric(a) || cmp(routeKey(a), routeKey(b)),
      )[0];
      if (r) choose(r, name);
    }
    const ordinary = pool
      .filter((r) => r.members.length >= 3 && r.members.length <= 6)
      .sort(
        (a, b) =>
          a.members.length - b.members.length || cmp(routeKey(a), routeKey(b)),
      );
    if (ordinary.length)
      choose(
        ordinary[Math.floor(ordinary.length / 2)],
        "middle ordinary 3–6 station class",
      );
  }
  const netSelection = new Map<
    string,
    (typeof nets)[number] & { reasons: string[] }
  >();
  function chooseNet(focus: string, view: View, reason: string) {
    const r = nets.find((x) => x.focus === focus && x.view === view);
    if (!r) {
      missing.push(view + "/" + focus + " (net) " + reason);
      return;
    }
    const k = view + "/" + focus;
    const prev = netSelection.get(k);
    if (prev) prev.reasons.push(reason);
    else netSelection.set(k, { ...r, reasons: [reason] });
  }
  for (const [id, vs] of [
    ["svbw", ["direct", "influence", "assets"]],
    ["svb", ["direct"]],
    ["svwl", ["direct", "assets"]],
    ["vbg", ["direct", "influence", "assets"]],
    ["svn", ["direct"]],
    ["sgvht", ["assets"]],
    ["rsgv", ["assets"]],
    ["helaba", ["direct"]],
    ["sparkasse-neckartal-odenwald", ["direct"]],
    ["vc-mittelrhein", ["influence"]],
    ["sparkasse-freiburg-noerdlicher-breisgau", ["assets"]],
    ["zv-sparkasse-niederbayern-mitte", ["assets"]],
    ["zv-sparkasse-kulmbach-kronach", ["assets"]],
    ["zv-sparkasse-eschenbach-neustadt-vohenstrauss", ["assets"]],
    ["zv-sparkasse-im-landkreis-neustadt-aisch-bad-windsheim", ["assets"]],
    ["sv-holding-stuttgart", ["assets"]],
    ["bsoe", ["assets"]],
    ["mbg-sachsen", ["assets"]],
  ] as const)
    for (const v of vs) chooseNet(id, v, "historical or native regression");
  for (const v of ["direct", "influence", "assets"] as const) {
    const pool = nets.filter((n) => n.view === v);
    for (const [reason, metric] of [
      ["largest net", (n: (typeof nets)[number]) => n.relationships],
      ["most members", (n: (typeof nets)[number]) => n.members],
    ] as const) {
      const n = pool.sort(
        (a, b) => metric(b) - metric(a) || cmp(a.focus, b.focus),
      )[0];
      if (n) chooseNet(n.focus, v, reason);
    }
    const ordinary = pool
      .filter((n) => n.members >= 2 && n.members <= 9)
      .sort((a, b) => a.members - b.members || cmp(a.focus, b.focus));
    if (ordinary.length)
      chooseNet(
        ordinary[Math.floor(ordinary.length / 2)].focus,
        v,
        "middle ordinary net",
      );
  }
  const unknown = exact
    ? [
        {
          project: "Mobil",
          kind: "net",
          view: "assets",
          part: 13,
          job: 163213496623,
        },
        {
          project: "iPhone",
          kind: "net",
          view: "assets",
          part: 13,
          job: 163213499256,
        },
        {
          project: "iPhone",
          kind: "way",
          view: "influence",
          part: 47,
          job: 163213499328,
        },
        ...[32, 33, 75, 76].map((part) => ({
          project: "Mobil",
          kind: "way",
          view: "assets",
          part,
          job: part < 40 ? 163213496838 : 163213496809,
        })),
        {
          project: "iPhone",
          kind: "way",
          view: "assets",
          part: 31,
          job: 163213499341,
        },
      ].map((x) => {
        const each = x.kind === "net" ? 80 : x.view === "assets" ? 25 : 40;
        const parts = Math.ceil(ids.length / each);
        const focus = ids.filter((_, i) => i % parts === x.part - 1);
        return {
          ...x,
          focus,
          routeCount:
            x.kind === "way"
              ? routes.filter(
                  (r) => r.view === x.view && focus.includes(r.focus),
                ).length
              : undefined,
        };
      })
    : [];
  const sorted = [...selected.values()].sort((a, b) =>
    cmp(routeKey(a), routeKey(b)),
  );
  const eligible = (id: string, v: Calculated) =>
    routes.some((r) => r.focus === id && r.view === v);
  const gestureCandidates = [
    ...new Set(routes.filter((r) => r.view === "assets").map((r) => r.focus)),
  ].sort(cmp);
  const knownGesture = [
    "landschaftliche-brandkasse-hannover",
    "sparkasse-saarbruecken",
    "ni",
    "stadt-heppenheim",
    "eifelkreis-bitburg-pruem",
    "helaba",
    "hsgv",
    "oesa-leben",
    "nordlb",
  ];
  const gestureIds = [
    ...new Set([
      ...knownGesture.filter((id) => eligible(id, "assets")),
      ...Array.from(
        { length: 16 },
        (_, i) =>
          gestureCandidates[
            Math.floor((i * (gestureCandidates.length - 1)) / 15)
          ],
      ),
    ]),
  ]
    .filter(Boolean)
    .slice(0, 16);
  const knownSky = [
    ...knownGesture,
    "gemeinde-brigachtal",
    "stadt-schriesheim",
    "zv-darmstadt-dieburg",
    "zv-sparkasse-muensterland-ost",
    "zv-sparkasse-an-volme-und-ruhr",
    "niederrheinische-sparkasse-rheinlippe",
    "vereinigte-sparkasse-im-maerkischen-kreis",
    "svbw",
    "svb",
    "svwl",
    "vbg",
  ];
  const skyIds = [...new Set(knownSky.filter((id) => byId.has(id)))];
  // Every historically named probe remains visible in the manifest, even
  // if the current data version cannot exercise its former gesture.
  const namedCoverage = knownSky.map((id) => {
    const namedGesture = knownGesture.includes(id);
    const exists = byId.has(id);
    const eligibleGesture = exists && eligible(id, "assets");
    if (namedGesture && eligibleGesture && !gestureIds.includes(id))
      throw Error("Named eligible gesture lost from sample: " + id);
    if (!exists) {
      missing.push("sky/" + id + " (historical institution not in this stock)");
      return {
        id,
        sky: {
          status: "unavailable",
          reason: "institution absent from this stock",
        },
        gesture: {
          status: "unavailable",
          reason: "institution absent from this stock",
        },
      };
    }
    return {
      id,
      sky: { status: "selected", reason: "named historical sky risk" },
      gesture: gestureIds.includes(id)
        ? {
            status: "selected",
            reason: namedGesture
              ? "named eligible historical focus"
              : "deterministic eligible sample",
          }
        : {
            status: "sky-only",
            reason: namedGesture
              ? "no opening assets way in this stock; historical anchor identity not an exercised focus gesture"
              : "historical sky risk, not a required way-gesture focus",
          },
    };
  });
  const routeCounts = Object.fromEntries(
    ["assets", "influence"].map((v) => [
      v,
      routes.filter((r) => r.view === v).length,
    ]),
  );
  // On the verified full stock every named regression must exist. If a later,
  // equally large stock removes one, require an explicit reviewed manifest change.
  if ((exact || ids.length >= 2197) && missing.length)
    throw Error("Mandatory regressions unresolved: " + missing.join("; "));
  if (
    process.env.ATLAS_EXPECT_STOCK &&
    digest !== process.env.ATLAS_EXPECT_STOCK
  )
    throw Error("Wrong stock: " + digest);
  const manifest = {
    digest,
    exact,
    counts: {
      institutions: ids.length,
      relationships: graph.relationships.length,
      routes: routes.length,
      selectedRoutes: sorted.length,
      selectedNets: netSelection.size,
    },
    routeCounts,
    gestureIds,
    skyIds,
    namedCoverage,
    routes: sorted,
    nets: [...netSelection.values()].sort((a, b) =>
      cmp(a.view + "/" + a.focus, b.view + "/" + b.focus),
    ),
    missing,
    unknown,
  };
  return manifest;
}
export type RepresentativeManifest = ReturnType<typeof representativeManifest>;
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  console.log(JSON.stringify(representativeManifest(), null, 2));
