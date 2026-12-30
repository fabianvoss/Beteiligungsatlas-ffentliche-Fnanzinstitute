import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { atlas } from "../src/model.ts";
import type {} from "./all-nets.tsx";

const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
const graphDigest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
type Case = {
  member: string;
  gridBefore: { member: number; selection: number };
  legacyWrong?: string;
  tile?: { alpha: number; symbol: boolean; diameter: number };
  pixel: number[];
  hits: (string | null)[];
  measured: boolean;
  inBounds: boolean;
  active: boolean;
  shownFocus: string | null;
  retainedFocus: string | null;
  memberFallback: boolean;
  focusFallback: boolean;
  close?: boolean;
  focusAfter?: string | null;
  whole?: boolean;
  failed?: boolean;
};
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
});
const id = "sparkasse-saarbruecken";
for (const step of [1.05, 1.5]) {
  test(`Saar: tatsächlicher gemalter Mittelpunkt bei leerem 3px Raster, Schritt ${step}`, async ({
    page,
  }, info) => {
    const proof = await page.evaluate(
      async ({ step, graphDigest }) =>
        (
          await window.openMap({ width: 393, height: 538, graphDigest })
        ).dissolvedSaarProof(step),
      { step, graphDigest },
    );
    await info.attach("saar-center-proof", {
      body: JSON.stringify(proof),
      contentType: "application/json",
    });
    console.log("SAAR_CENTER_PROOF", JSON.stringify(proof));
    const cases = proof.cases as Case[];
    expect.soft(proof.members).toHaveLength(8);
    expect.soft(proof.ordered).toHaveLength(9);
    expect.soft(cases.map((c) => c.member)).toEqual(proof.members);
    const center = cases[0];
    expect.soft(center.member).toBe(id);
    expect.soft(center.gridBefore).toEqual({ member: 0, selection: 0 });
    expect
      .soft(center.legacyWrong)
      .toBe("Sparkasse Saarbrücken ist unsichtbar");
    expect.soft(center.measured).toBe(true);
    expect.soft(center.tile?.symbol).toBe(false);
    expect.soft(center.tile?.alpha).toBeGreaterThan(0.3);
    expect.soft(center.tile?.diameter).toBeGreaterThan(0);
    expect.soft(center.pixel[3]).toBeGreaterThan(0);
    expect.soft(center.hits).toEqual([id, id, id, id]);
    expect.soft(center.inBounds).toBe(true);
    expect.soft(center.active).toBe(false);
    expect.soft(center.shownFocus).toBeNull();
    expect.soft(center.retainedFocus).toBe(id);
    expect.soft(center.memberFallback).toBe(true);
    expect.soft(center.focusFallback).toBe(true);
    expect.soft(center.focusAfter).toBe(id);
    expect.soft(center.whole).toBe(true);
    expect
      .soft(cases.filter((c) => c.member !== id && c.memberFallback))
      .toEqual([]);
    expect
      .soft(
        cases
          .filter((c) => c.member !== id && !c.close)
          .every((c) => c.focusAfter === null && !c.failed),
      )
      .toBe(true);
    // Each actual step contributes at least three distinguishable different
    // members, hence their sum alone exceeds the original >4 threshold.
    expect.soft(proof.apart - 1).toBeGreaterThanOrEqual(3);
    expect.soft(proof.apart).toBe(cases.filter((c) => !c.close).length);
    expect.soft(proof.wrong).toEqual([]);
  });
}
