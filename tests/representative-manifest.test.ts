import { test } from "node:test";
import { ok } from "node:assert/strict";
import { representativeManifest } from "./representative-manifest.ts";
import { atlas } from "../src/model.ts";
import { associationWayRisks } from "./association-way-risks.ts";

test("Native baseline and association route risks stay mandatory regardless of metric ranking", () => {
  const manifest = representativeManifest();
  for (const [focus, target] of [
    atlas.associationEndpoints
      ? associationWayRisks.dense.active
      : associationWayRisks.dense.original,
    ["landkreis-mayen-koblenz", "assistance-partner-verwaltung"],
    ["landkreis-mayen-koblenz", "oev-online-dienste"],
  ]) {
    const identity = `assets/${focus}/${focus}/${target}`;
    const route = manifest.routes.find(
      (r) =>
        r.view === "assets" &&
        r.focus === focus &&
        r.source === focus &&
        r.target === target,
    );
    ok(
      route?.reasons.some((reason) =>
        reason.includes("native baseline 52789848362"),
      ) ||
        manifest.missing.some(
          (missing) =>
            missing.startsWith(identity + " (0) ") &&
            missing.includes("native baseline 52789848362"),
        ),
      identity,
    );
  }
  if (!manifest.exact) {
    const identity =
      "assets/landkreis-mayen-koblenz/landkreis-mayen-koblenz/sparkassen-pensionskasse";
    const route = manifest.routes.find(
      (r) => [r.view, r.focus, r.source, r.target].join("/") === identity,
    );
    ok(
      route?.reasons.some((reason) => reason.includes("53070199838")) ||
        manifest.missing.some(
          (missing) =>
            missing.startsWith(identity + " (0) ") &&
            missing.includes("53070199838"),
        ),
      identity,
    );
  }
  if (!atlas.associationEndpoints) return;
  for (const {
    active: [focus, target],
    reason,
  } of Object.values(associationWayRisks)) {
    const route = manifest.routes.find(
      (row) =>
        row.view === "assets" &&
        row.focus === focus &&
        row.source === focus &&
        row.target === target,
    );
    ok(route && route.reasons.includes(reason), `${focus} → ${target}`);
    ok(route.branching > 1, `${focus} → ${target}`);
  }
});
