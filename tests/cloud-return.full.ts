import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { atlas } from "../src/model.ts";
import { phone } from "./controls.ts";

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

test("Zurück: direct ohne Bewegung stellt SVB, SVBW und SVN exakt wieder her", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  expect(phone(page)).toBe(true);
  const part = ["svb", "svbw", "svn"];
  const got = await page.evaluate(
    async ({ size, view, foot, part }) =>
      (await window.openMap(size)).returned(part, view, foot),
    {
      size: { width: 393, height: 538, graphDigest },
      view: "direct" as const,
      foot: 103,
      part,
    },
  );
  expect(got.count).toBe(part.length);
  expect(got.found).toEqual([]);
});
