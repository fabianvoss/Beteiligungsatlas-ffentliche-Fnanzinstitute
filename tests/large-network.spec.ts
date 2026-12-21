import { test, expect } from "@playwright/test";
import { build } from "esbuild";

test("4.410 Institutionen in getrennten Teilnetzen mit gemeinsamen Beteiligungen", async ({
  page,
  browser,
}, info) => {
  test.skip(
    info.project.name !== "Desktop" || !!process.env.ATLAS_URL,
    "Nur lokale Testdaten",
  );
  const { outputFiles } = await build({
    entryPoints: ["tests/large-network.tsx", "src/style.css"],
    bundle: true,
    write: false,
    outdir: "test-results",
    loader: { ".woff2": "dataurl" },
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await page.setContent('<div id="root"></div>');
  for (const file of outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = (name: string) =>
    graph.getByRole("button", { name, exact: true });
  await expect(graph).toBeVisible();
  await expect(graph.getByText("000-0")).not.toBeVisible();
  await page.screenshot({ path: info.outputPath("overview.png") });
  const camera = await graph.boundingBox();
  const x = camera!.width / 2,
    y = camera!.height / 2;
  await page.evaluate(() => {
    for (const type of ["wheel", "pointermove", "click"]) {
      document.addEventListener(
        type,
        (e) => {
          if (e.type === "pointermove" && !(e as PointerEvent).buttons) return;
          if (
            e.type === "click" &&
            !(e.target as Element).closest("button[aria-pressed]")
          )
            return;
          const start = performance.now();
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              performance.measure(type, { start, end: performance.now() });
            }),
          );
        },
        true,
      );
    }
  });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 42, y + 32, { steps: 10 });
  await page.mouse.up();
  await page.mouse.wheel(0, -2150);
  await expect(node("000-0")).toBeInViewport();
  await expect(node("000-0")).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({ path: info.outputPath("zoom.png") });
  for (const id of ["000-0", "000-1", "000-9", "000-2", "000-0"]) {
    await node(id).click();
    await expect(node(id)).toHaveAttribute("aria-pressed", "true");
    await expect(node(id)).toHaveCount(1);
    await node(id).hover();
    if (id === "000-1") {
      await page.screenshot({ path: info.outputPath("shared.png") });
      await expect(graph.getByRole("button", { name: /^000-1 →/ })).toHaveCount(
        2,
      );
      await expect(graph.getByRole("button", { name: /→ 001-/ })).toHaveCount(
        0,
      );
    }
  }
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await expect(graph.getByText("000-0")).not.toBeVisible();
  console.log(
    browser.version(),
    await page.evaluate(() =>
      performance
        .getEntriesByType("measure")
        .map((e) => [e.name, Math.round(e.duration)]),
    ),
  );
});
