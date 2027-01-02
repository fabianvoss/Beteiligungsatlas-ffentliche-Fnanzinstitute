import { readFileSync } from "node:fs";
import type { Plugin } from "esbuild";
import type { atlas } from "../src/model.ts";
import type { RepresentativeManifest } from "./representative-manifest.ts";

/** #190 removes only the economic use of these unquoted memberships. */
export const associationWayRisks = {
  branched: {
    original: ["stadt-velbert", "siz-service"],
    active: ["rsgv", "siz-service"],
    membership: "sparkasse-hilden-ratingen-velbert-rsgv",
    paths: 5,
    lines: 15,
    reason: "branched actual path",
  },
  dissolve: {
    original: ["sparkasse-saarbruecken", "buergschaftsbank-saarland"],
    active: ["sparkasse-saarbruecken", "deutsche-rueck"],
    membership: "sparkasse-saarbruecken-svsaar",
    paths: 3,
    lines: 9,
    reason: "historical dissolve",
  },
  dense: {
    original: ["alb-donau-kreis", "mbg-baden-wuerttemberg"],
    active: ["svbw", "mbg-baden-wuerttemberg"],
    membership: "sparkasse-ulm-mitglied-svbw",
    paths: 14,
    lines: 25,
    reason: "native baseline 52789848362 (Mobil)",
  },
} as const;

/** Reproduce the original layout on the same recorded links in the browser. */
export const legacyAssociationRules: Plugin = {
  name: "legacy-association-rules",
  setup(builder) {
    builder.onLoad({ filter: /[\\/]src[\\/]association-policy\.ts$/ }, () => ({
      contents: "export const currentAssociationOptions = undefined;",
      loader: "ts",
    }));
  },
};

/** Use the sealed relationship identities, not the candidate's new OEV paths. */
export function archivedOevWay(source: string) {
  const archive: RepresentativeManifest = JSON.parse(
    readFileSync(
      new URL(
        "../docs/research/qa-216/representative-ec99.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const route = archive.routes.find(
    (r) =>
      r.view === "assets" &&
      r.focus === source &&
      r.source === source &&
      r.target === "oev-online-dienste",
  );
  if (!route) throw Error(`Missing archived OEV way from ${source}`);
  return route;
}

export function hasArchivedWayRelationships(
  model: typeof atlas,
  route: ReturnType<typeof archivedOevWay>,
) {
  // A way can use recorded relationships outside the visible graph.
  return route.steps.every(({ id, from, to }) => {
    try {
      const { source, target } = model.relationship(id);
      return source === from && target === to;
    } catch {
      return false;
    }
  });
}

export function originalWaySteps(
  model: typeof atlas,
  source: string,
  target: string,
) {
  return [
    ...new Map(
      model.capitalShare(source, target).paths.flatMap((path) =>
        path.steps.map(
          (step) =>
            [
              step.id,
              {
                id: step.id,
                from: step.source,
                to: step.target,
                share: step.share,
              },
            ] as const,
        ),
      ),
    ).values(),
  ];
}
