import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { settled } from "./controls.ts";

const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
test("Actual BY SVB opening hub trace", async ({ page }, info) => {
  await page.goto(pathToFileURL("dist/index.html").href);
  await settled(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const publicOpening = await graph.evaluate((el) => {
    const names = [...el.querySelectorAll(".planet")].map((e) => ({
      label: e.getAttribute("aria-label"),
      box: e.getBoundingClientRect().toJSON(),
    }));
    const canvas = el.querySelectorAll("canvas")[1],
      rect = canvas.getBoundingClientRect();
    return {
      width: el.clientWidth,
      height: el.clientHeight,
      canvas: rect.toJSON(),
      names,
    };
  });
  await info.attach("actual public opening screenshot", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  const scale = Math.min(
    2,
    Math.max(
      1,
      Math.min(publicOpening.width / 1500, publicOpening.height / 800),
    ),
  );
  const harness = await page.context().newPage();
  await harness.emulateMedia({ reducedMotion: "reduce" });
  await harness.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? harness.addStyleTag({ content: text })
      : harness.addScriptTag({ content: text }));
  const trace = await harness.evaluate(
    async (size) => (await window.openMap(size)).hubOpeningTrace("svb"),
    {
      width: publicOpening.width / scale,
      height: publicOpening.height / scale,
    },
  );
  const pixel = await graph.evaluate(
    (el, p) => {
      const canvas = el.querySelectorAll("canvas")[1],
        box = canvas.getBoundingClientRect(),
        ratio = canvas.width / box.width;
      return Array.from(
        canvas
          .getContext("2d")!
          .getImageData(Math.round(p.x * ratio), Math.round(p.y * ratio), 1, 1)
          .data,
      );
    },
    { x: trace.home.point.x * scale, y: trace.home.point.y * scale },
  );
  const evidence = { publicOpening, trace, pixel, scale };
  await info.attach("BY SVB native rank room and exact near", {
    body: JSON.stringify(evidence),
    contentType: "application/json",
  });
  console.log("SVB_NATIVE", JSON.stringify(evidence));
  expect(trace.home.degree).toBe(121);
  expect(publicOpening.names.some((n) => n.label === "SVB")).toBe(false);
  await harness.close();
});
