import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { atlas } from "../src/model.ts";
import { waySurvey } from "./stock.ts";

const digest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
const size = { width: 1264, height: 418, graphDigest: digest };
const foot = { foot: 79, sentence: 19 };
const part = {
  every: 1,
  parts: Math.ceil(atlas.graph.institutions.length / 25),
  part: 0,
};
const ids = atlas.graph.institutions
  .filter((_, i) => i % part.parts === 0)
  .map((n) => n.id);
const focus = "landkreis-germersheim";
const surveyed = waySurvey(atlas);
const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});

test("Original Vermögen Teil1 focus 14/25 Germersheim, all 43 exact ordered ways", async ({
  page,
}) => {
  expect(test.info().project.name).toBe("Desktop");
  expect(test.info().timeout).toBe(30000);
  expect(digest).toBe(
    "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe",
  );
  expect(ids).toHaveLength(25);
  expect(ids[13]).toBe(focus);
  expect(ids.reduce((sum, id) => sum + surveyed(id).assets, 0)).toBe(376);
  expect(surveyed(focus).assets).toBe(43);

  // The same domain-route identities as the original sightNets view: stakes
  // first followed by open supported lines, with the original steps in order.
  const { stakes, supported } = atlas.assetsNet(focus, []);
  const manifest = [
    ...stakes.map(({ source, target, steps }) => ({
      focus,
      source,
      target,
      steps: steps.map(({ from, to, id }) => ({ from, to, id })),
    })),
    ...supported
      .filter((s) => s.open)
      .map(({ source, target, id }) => ({
        focus,
        source,
        target,
        steps: [{ from: source, to: target, id }],
      })),
  ];
  expect(manifest).toHaveLength(43);
  const manifestHash = createHash("sha256")
    .update(JSON.stringify(manifest))
    .digest("hex");
  expect(manifestHash).toBe(
    "3970d26e0e3edbcf6aeaf9d73d4737206b992dc08cadd15613192466bbd9bbf9",
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  const start = Date.now();
  const actual = await page.evaluate(
    async ({ size, part, foot }) => {
      const map = await window.openMap(size);
      const selected = map.some(part).slice(13, 14);
      return { selected, ...map.ways(selected, "assets", foot) };
    },
    { size, part, foot },
  );
  console.log(
    "WAY_FOCUS_CORRECTED " +
      JSON.stringify({
        manifestHash,
        elapsedMs: Date.now() - start,
        ...actual,
      }),
  );
  expect(actual.selected).toEqual([focus]);
  expect(actual.count).toBe(43);
  expect(actual.nearProofs).toHaveLength(1);
  expect(actual.nearProofs[0]).toMatchObject({
    member: "bsoe",
    restored: true,
    nameHit: "institution:bsoe",
    nameRoundedHit: "institution:bsoe",
    reason: "actual same-zoom full name and incident values",
  });
  expect(actual.found).toEqual([]);
});
