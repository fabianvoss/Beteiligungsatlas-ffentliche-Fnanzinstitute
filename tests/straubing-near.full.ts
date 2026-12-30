import { build } from "esbuild";
import { test, expect } from "@playwright/test";
import type {} from "./straubing-near-harness.tsx";
import type {} from "./straubing-near-probe.ts";
const bundle = build({
  entryPoints: ["tests/straubing-near-probe.ts", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
test("Actual native ordinary near recovery; prospective priority deferral remains explicitly diagnostic", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  const result = await page.evaluate(async () => {
    const map = await window.openMap({ width: 393, height: 566 });
    const focus = "zv-sparkasse-niederbayern-mitte";
    const flaws = map.nets([focus], "assets"),
      opening = window.straubingNearSnapshot!(),
      near = [];
    let previous = 1;
    for (const ratio of [1.1, 1.2, 1.3, 1.4, 1.5, 1.6]) {
      const gesture = map.straubingMove(ratio / previous),
        snapshot = window.straubingNearSnapshot!();
      near.push({ requestedRatio: ratio, gesture, snapshot });
      previous = ratio;
    }
    // Real production selection re-opened. Prospective A is a separate
    // diagnostic painting only, not the source of the near snapshots.
    const reopen = map.nets([focus], "assets");
    const prospective = window.straubingDeferralDiagnostic!();
    return { flaws, opening, near, reopen, prospective };
  });
  console.log(
    "ATLAS_STRAUBING_NEAR " +
      JSON.stringify({ project: test.info().project.name, ...result }),
  );
  expect(result.flaws).toEqual([
    "Zweckverband Sparkasse Straubing-Bogen-Dingolfing-Landau, assets: ohne eigenen Namen",
  ]);
  expect(result.opening.own.length).toBe(41);
  expect(result.opening.sceneExact.length).toBe(41);
  expect(
    result.near.some((x) => x.snapshot.bothRecovered),
    "Actual unchanged production near zoom must recover selected full name and all three existing full names/visible quote-status rows",
  ).toBe(true);
});
