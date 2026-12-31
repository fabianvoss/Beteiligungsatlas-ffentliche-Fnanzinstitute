import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import { choose } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import type {} from "./cloud-union-entry.ts";

test("SVBW current BW actual union all station details and individual relations", async ({
  page,
}, info) => {
  test.setTimeout(300_000);
  const { outputFiles } = await build({
    entryPoints: ["tests/cloud-union-entry.ts", "src/style.css"],
    outdir: "dist",
    bundle: true,
    write: false,
    format: "iife",
    target: "es2022",
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const content = (suffix: string) =>
    outputFiles.find((f) => f.path.endsWith(suffix))!.text;
  const url = "http://localhost:3000/";
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${content(".css")}</style><div id="root"></div><script>${content(".js")}</script></html>`,
    }),
  );
  await page.setViewportSize(
    info.project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.evaluate(async () => {
    await document.fonts.load("500 12px Plex");
    await document.fonts.load("400 11px Plex");
  });

  await choose(page, "SVBW");
  page.on("console", (m) => {
    if (m.text().startsWith("ATLAS_UNION_PROGRESS")) console.log(m.text());
  });
  const result = await page.evaluate(() => window.cloudUnion());
  await info.attach("full actual union", {
    contentType: "application/json",
    body: JSON.stringify(result),
  });
  console.log(
    "ATLAS_UNION_RESULT",
    JSON.stringify({
      project: info.project.name,
      poses: result.poses,
      targets: result.targets,
      missing: result.missing,
      lines: result.opening.lines.length,
      minResidual: Math.min(...result.opening.lines.map((l) => l.residual)),
    }),
  );
  const own = recordedLines(atlas.graph).filter(
    (l) => l.source === "svbw" || l.target === "svbw",
  );
  const ids = [
    ...new Set(["svbw", ...own.flatMap((l) => [l.source, l.target])]),
  ].sort();
  expect(ids.length).toBeGreaterThan(500);
  expect(own.length).toBeGreaterThan(500);
  expect(result.opening.members.map((p) => p.id).sort()).toEqual(ids);
  expect(
    result.opening.members.filter(
      (p) =>
        !p.inside ||
        !p.painted ||
        !p.exact ||
        !("institution" in p.exact) ||
        p.exact.institution !== p.id ||
        !p.hit ||
        !("institution" in p.hit) ||
        p.hit.institution !== p.id,
    ),
  ).toEqual([]);
  expect(result.opening.lines.map((l) => l.id).sort()).toEqual(
    own.map((l) => l.id).sort(),
  );
  expect(
    result.opening.lines.filter((l) => !l.painted || l.residual < 1),
  ).toEqual([]);
  expect(result.missing.members).toEqual([]);
  expect(result.missing.lines).toEqual([]);
  expect(result.coveredMembers.sort()).toEqual(ids);
  expect(result.coveredLines.sort()).toEqual(own.map((l) => l.id).sort());
});
