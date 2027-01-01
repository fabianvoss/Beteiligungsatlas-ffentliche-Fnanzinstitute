import { test } from "node:test";
import { ok } from "node:assert/strict";
import { representativeManifest } from "./representative-manifest.ts";

test("native baseline red route identities are mandatory regardless of metric ranking", () => {
  const manifest = representativeManifest();
  for (const [focus, target] of [
    ["alb-donau-kreis", "mbg-baden-wuerttemberg"],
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
});
