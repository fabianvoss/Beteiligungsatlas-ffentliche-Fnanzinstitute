import type { Plugin } from "esbuild";
import type { atlas } from "../src/model.ts";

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
