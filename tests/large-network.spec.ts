import { test, expect, type Page } from "@playwright/test";
import { build } from "esbuild";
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
  await page.setContent('<div id="root"></div>');
  if (fixture)
    await page
      .locator("#root")
      .evaluate(
        (root, data) => root.setAttribute("data-graph", JSON.stringify(data)),
        fixture,
      );
  for (const file of outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: style(file.text) });
    else await page.addScriptTag({ content: file.text });
  }
}

// The hub's distance in pixels from the middle of the overview.
async function hubOffset(page: Page, width: number, height: number) {
  const [x, y] = await page.evaluate(
    () => JSON.parse(document.body.dataset.hub!) as number[],
  );
  return {
    x: x * Math.min(width / 2 - 196, 510),
    y: y * Math.min(height * 0.385, 390),
  };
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
  await expect(graph.getByText("000-0")).not.toBeVisible();
  await page.screenshot({ path: info.outputPath("overview.png") });
  const camera = await graph.boundingBox();
  const x = camera!.width / 2,
    y = camera!.height / 2;
  const hub = await hubOffset(page, camera!.width, camera!.height);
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
  // Zooming keeps the point under the mouse in place.
  await page.mouse.move(x + 42 + hub.x, camera!.y + y + 32 + hub.y);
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
      .evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
  const zoomIn = page.getByRole("button", { name: "Vergrößern" });
  const home = page.getByRole("button", { name: "Gesamtansicht" });
  await expect(graph.locator("canvas")).toBeVisible();
  const fallback = await picture();
  deliver();
  await expect.poll(picture).not.toEqual(fallback);
  // Ein späteres Neuzeichnen ändert dann nichts mehr.
  const first = await picture();
  await zoomIn.click();
  await expect.poll(picture).not.toEqual(first);
  await home.click();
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
  await node("B").click();
  // E is two steps from X and may lie outside the focused picture.
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await node("B").hover();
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
  const hub = await hubOffset(page, box.width, box.height);
  const light = { x: x + 150 + hub.x, y: box.y + y + hub.y };
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 150, y, { steps: 5 });
  await page.mouse.up();
  const path = await page.evaluateHandle(() => ({
    positions: new Promise<number[]>((resolve) => {
      document.addEventListener(
        "click",
        () => {
          const samples: number[] = [];
          const start = performance.now();
          function read() {
            const focus = document
              .querySelector('[aria-pressed="true"]')
              ?.getBoundingClientRect();
            if (focus) samples.push(focus.x + focus.width / 2);
            // Record until the focus has moved and come to rest. A fixed
            // time would cut the movement short on a busy machine.
            const recent = samples.slice(-10);
            const rested =
              recent.length === 10 &&
              recent[0] !== samples[0] &&
              recent.every((left) => left === recent[0]);
            if (!rested && performance.now() - start < 5000)
              requestAnimationFrame(read);
            else resolve(samples);
          }
          requestAnimationFrame(read);
        },
        { once: true, capture: true },
      );
    }),
  }));
  await page.mouse.move(light.x, light.y);
  await expect(graph.getByRole("tooltip")).toHaveText("000-0");
  await page.mouse.move(light.x, 0);
  await expect(graph.getByRole("tooltip")).toHaveCount(0);
  await page.mouse.move(light.x, light.y);
  await expect(graph.getByRole("tooltip")).toHaveText("000-0");
  await page.mouse.click(light.x, light.y);
  await expect(
    graph.getByRole("button", { name: "000-0", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const samples = await path.evaluate((recording) => recording.positions);
  expect(samples.some((left) => left > x + 5 && left < light.x - 1)).toBe(true);
  expect(samples.at(-1)).toBeCloseTo(x, 0);
});

test("Verblasste Piktogramme zeigen beim Überfahren und Tastaturfokus ihren Namen", async ({
  page,
}, info) => {
  test.skip(!!process.env.ATLAS_URL, "Nur lokale Testdaten");
  await renderNetwork(page, {
    institutions: [..."XABCD"].map((id) => ({ id, short: id, kind: "Land" })),
    relationships: ["AX", "BX", "CX", "DX"].map(([source, target]) => ({
      source,
      target,
      id: source + target,
      bp: null,
      kind: "Trägerschaft",
      kinds: ["Trägerschaft"],
    })),
  });
  const node = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await node("A").click();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  const dim = node("B");
  await expect(dim).toHaveClass(/fade/);
  await expect(dim.locator("svg")).toBeVisible();
  const label = dim.locator(".map-tooltip");
  await expect(label).not.toBeVisible();
  if (info.project.name === "Mobil") {
    await dim.tap();
    await expect(dim).toHaveAttribute("aria-pressed", "true");
    await expect(dim.getByText("B", { exact: true })).toBeVisible();
  } else {
    await dim.hover();
    await expect(label).toBeVisible();
    await expect(label).toHaveText("B");
    await page.getByRole("button", { name: "Gesamtansicht" }).hover();
    await expect(label).not.toBeVisible();
    await page.keyboard.press("Tab");
    await dim.focus();
    await expect(label).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(dim).toHaveAttribute("aria-pressed", "true");
  }
});
