import { test, expect, type Page } from "@playwright/test";
import { settled, wholeNet, zoom } from "./controls.ts";
import { build } from "esbuild";
import { mount } from "./render.ts";
import type { Graph } from "../src/atlas.ts";

async function renderNetwork(
  page: Page,
  fixture?: Graph,
  style = (css: string) => css,
) {
  const { outputFiles } = await build({
    entryPoints: ["tests/large-network.tsx", "src/style.css"],
    bundle: true,
    write: false,
    outdir: "test-results",
    loader: { ".woff2": "dataurl" },
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await mount(page, outputFiles, {
    style,
    root: fixture && JSON.stringify(fixture),
  });
}

/** A star without a name in the open sky, which shows it under the mouse. */
async function starNear(page: Page, x: number, y: number) {
  await settled(page);
  const hint = page.locator(".map-tooltip");
  for (let i = 0; i < 400; i++) {
    const [angle, off] = [i * 2.4, 6 * Math.sqrt(i)];
    const at = { x: x + off * Math.cos(angle), y: y + off * Math.sin(angle) };
    await page.mouse.move(at.x, at.y);
    await settled(page);
    const text = await hint.evaluateAll((all) => all[0]?.textContent);
    if (text) return { ...at, name: text };
  }
  throw new Error("Kein Stern in der Nähe");
}

test("4.410 Institutionen in getrennten Teilnetzen mit gemeinsamen Beteiligungen", async ({
  page,
  browser,
}, info) => {
  test.skip(
    info.project.name !== "Desktop" || !!process.env.ATLAS_URL,
    "Nur lokale Testdaten",
  );
  await renderNetwork(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = (name: string) =>
    graph.getByRole("button", { name, exact: true });
  await expect(graph).toBeVisible();
  await expect(graph.getByText(/^\d+-9$/)).toHaveCount(0);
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
  // Zooming keeps the star under the mouse in place.
  const net = "000";
  await settled(page);
  const hub = (await node(`${net}-0`).boundingBox())!;
  await page.mouse.move(hub.x + hub.width / 2, hub.y + hub.height / 2);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -500);
  await settled(page);
  await expect(node(`${net}-0`)).toBeInViewport();
  await expect(node(`${net}-0`)).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({ path: info.outputPath("zoom.png") });
  for (const n of [0, 1, 9, 2, 0]) {
    const id = `${net}-${n}`;
    await settled(page);
    await node(id).click();
    await expect(node(id)).toHaveAttribute("aria-pressed", "true");
    await expect(node(id)).toHaveCount(1);
    await node(id).hover();
    if (n === 1) {
      await settled(page);
      await page.screenshot({ path: info.outputPath("shared.png") });
      const own = graph.locator(".quote:not(.beyond)");
      await expect(own).toHaveCount(2);
      for (const line of await own.all())
        await expect(line).toHaveAccessibleName(new RegExp(`^${id} → ${net}-`));
    }
  }
  await wholeNet(page);
  await settled(page);
  await expect(graph.getByText(`${net}-1`)).toHaveCount(0);
  console.log(
    browser.version(),
    await page.evaluate(() =>
      performance
        .getEntriesByType("measure")
        .map((e) => [e.name, Math.round(e.duration)]),
    ),
  );
});

test("Die Gesamtansicht aus Lichtpunkten übernimmt die Schrift des Atlas, sobald sie geladen ist", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur lokale Testdaten");
  // Die Schrift kommt erst an, nachdem das Netz gezeichnet ist.
  let deliver = () => {};
  const drawn = new Promise<void>((resolve) => (deliver = resolve));
  const font = "https://schrift.test/plex.woff2";
  let data = "";
  await page.route(font, async (route) => {
    await drawn;
    await route.fulfill({
      body: Buffer.from(data, "base64"),
      contentType: "font/woff2",
      headers: { "access-control-allow-origin": "*" },
    });
  });
  const hubs = ["Hamburg", "Hannover", "Göttingen"];
  const members = hubs.flatMap((hub) =>
    Array.from({ length: 35 }, (_, i) => ({ hub, id: `${hub} ${i}` })),
  );
  await renderNetwork(
    page,
    {
      institutions: [...hubs, ...members.map(({ id }) => id)].map((id) => ({
        id,
        short: id,
        kind: "Verband",
      })),
      relationships: members.map(({ hub, id }) => ({
        source: id,
        target: hub,
        id,
        bp: null,
        kind: "Mitgliedschaft",
        kinds: ["Mitgliedschaft"],
      })),
    },
    (css) =>
      css.replace(
        /url\("?data:font\/woff2;base64,([^")]+)"?\)/,
        (_, base64) => {
          data = base64;
          return `url(${font})`;
        },
      ),
  );
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const picture = () =>
    graph
      .locator("canvas")
      .last()
      .evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
  await settled(page);
  const fallback = await picture();
  deliver();
  await expect.poll(picture).not.toEqual(fallback);
  // Ein späteres Neuzeichnen ändert dann nichts mehr.
  const first = await picture();
  await zoom(page, "in");
  await expect.poll(picture).not.toEqual(first);
  await wholeNet(page);
  await expect.poll(picture).toEqual(first);
});

test("Beim Fokuswechsel bleiben der vorige Nachbar und weitere Institutionen getrennt", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur lokale Testdaten");
  await renderNetwork(page, {
    institutions: [..."XABCDEF"].map((id) => ({ id, short: id, kind: "Land" })),
    relationships: ["AX", "BX", "CX", "DX", "AE", "BF"].map(
      ([source, target]) => ({
        source,
        target,
        id: source + target,
        bp: null,
        kind: "Trägerschaft",
        kinds: ["Trägerschaft"],
      }),
    ),
  });
  const node = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await node("X").click();
  await settled(page);
  await node("B").click();
  await settled(page);
  // E is two steps from X and may lie outside the focused picture.
  for (let i = 0; i < 3 && !(await node("E").count()); i++) {
    await zoom(page, "out");
    await settled(page);
  }
  const previous = (await node("X").boundingBox())!;
  const other = (await node("E").boundingBox())!;
  expect(
    Math.hypot(previous.x - other.x, previous.y - other.y),
  ).toBeGreaterThan(previous.width);
  await node("X").click();
  await expect(node("X")).toHaveAttribute("aria-pressed", "true");
});

test("Ein Klick auf einen Lichtpunkt führt fließend zum Fokus", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Desktop" || !!process.env.ATLAS_URL,
    "Nur lokale Testdaten",
  );
  await renderNetwork(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  await expect(graph).toBeVisible();
  const box = (await graph.boundingBox())!;
  const x = box.width / 2,
    y = box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 150, y, { steps: 5 });
  await page.mouse.up();
  const light = await starNear(page, x + 150, box.y + y);
  // Beyond the edge of the net.
  await page.mouse.move(light.x, box.y + box.height + 20);
  await expect(graph.locator(".map-tooltip")).toHaveCount(0);
  await page.mouse.move(light.x, light.y);
  await expect(graph.locator(".map-tooltip")).toHaveText(light.name);
  // Counts the different pictures on the way.
  const flight = await page.evaluateHandle(() => {
    const net = document.querySelector(".viewport")!;
    const canvas = net.querySelectorAll("canvas")[1];
    // Reading a canvas for the first time takes longer than the whole way.
    canvas.toDataURL();
    return {
      frames: new Promise<number>((resolve) => {
        // The map keeps the click for itself.
        window.addEventListener(
          "pointerup",
          async () => {
            const frame = () => new Promise(requestAnimationFrame);
            const chosen = () => net.querySelector('[aria-pressed="true"]');
            const seen = new Set<string>();
            while (!chosen() || net.getAttribute("aria-busy") === "true") {
              seen.add(canvas.toDataURL());
              await frame();
            }
            resolve(seen.size);
          },
          { once: true, capture: true },
        );
      }),
    };
  });
  await page.mouse.click(light.x, light.y);
  const node = graph.getByRole("button", { name: light.name, exact: true });
  await expect(node).toHaveAttribute("aria-pressed", "true");
  expect(await flight.evaluate((path) => path.frames)).toBeGreaterThan(3);
  const at = (await node.boundingBox())!;
  expect(at.x + at.width / 2).toBeCloseTo(box.x + x, 0);
});
