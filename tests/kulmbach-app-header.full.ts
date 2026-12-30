import { expect, test, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { atlas } from "../src/model.ts";
import { choose, show, settled, zoom, net } from "./controls.ts";

const id = "zv-sparkasse-kulmbach-kronach";
const expected =
  "Zweckverband Sparkasse Kulmbach-Kronach-Ludwigsstadt mit Märkten Thurnau, Wirsberg und Marktschorgast";
const normal = (s: string) => s.replace(/[\s\u00ad-]/g, "").toLowerCase();
const center = (b: {
  x: number;
  y: number;
  width: number;
  height: number;
}) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
});

async function snapshot(page: Page) {
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const title = preview.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  await expect(
    net(page).getByRole("button", { name: expected, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    preview.getByRole("button", { name: "Ansicht: Vermögen" }),
  ).toBeVisible();
  const geometry = await title.evaluate((h) => {
    const rect = (r: DOMRect | DOMRectReadOnly) => ({
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    });
    const heading = rect(h.getBoundingClientRect());
    const container = h.closest(".title")!;
    const titleBox = rect(container.getBoundingClientRect());
    const preview = h.closest(".preview")!;
    const previewBox = rect(preview.getBoundingClientRect());
    const controlArea = rect(h.closest(".controls")!.getBoundingClientRect());
    const pageHeader = rect(
      document.querySelector("header")!.getBoundingClientRect(),
    );
    const map = rect(
      document.querySelector(".viewport")!.getBoundingClientRect(),
    );
    const viewport = {
      left: 0,
      top: 0,
      right: innerWidth,
      bottom: innerHeight,
    };
    const range = document.createRange();
    range.selectNodeContents(h);
    const lines = [...range.getClientRects()]
      .filter((r) => r.width > 0 && r.height > 0)
      .map(rect);
    const controls = [...preview.querySelectorAll("button")].map((b) => ({
      name: b.getAttribute("aria-label"),
      ...rect(b.getBoundingClientRect()),
    }));
    const clips: {
      box: ReturnType<typeof rect>;
      x: string;
      y: string;
      name: string;
    }[] = [];
    for (let e: Element | null = h; e; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (c.overflowX !== "visible" || c.overflowY !== "visible")
        clips.push({
          box: rect(e.getBoundingClientRect()),
          x: c.overflowX,
          y: c.overflowY,
          name: e.className.toString(),
        });
    }
    const epsilon = 1.0; // fractional CSS pixel rounding, not text clipping
    const inside = (
      a: { left: number; right: number; top: number; bottom: number },
      b: typeof viewport,
      x = true,
      y = true,
    ) =>
      (!x || (a.left >= b.left - epsilon && a.right <= b.right + epsilon)) &&
      (!y || (a.top >= b.top - epsilon && a.bottom <= b.bottom + epsilon));
    const overlaps = (a: typeof viewport, b: typeof viewport) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > epsilon &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > epsilon;
    const visible =
      lines.length > 0 &&
      lines.every(
        (l) =>
          inside(l, viewport) &&
          // Native RED run52730764100 measured the first font line extending
          // 2px above the nonclipping flex child (preview). This is not a
          // clip: check its horizontal limits and actual surrounding layout
          // (controls region, preceding header, map and clipping ancestors).
          inside(l, previewBox, true, false) &&
          inside(l, controlArea) &&
          !overlaps(l, pageHeader) &&
          l.bottom <= map.top + epsilon &&
          inside(l, heading, true, false) &&
          clips.every((c) =>
            inside(l, c.box, c.x !== "visible", c.y !== "visible"),
          ) &&
          controls.every((b) => !overlaps(l, b)),
      );
    const controlsVisible = controls.every(
      // Native RED run52740358980 showed the actual desktop Back button
      // extends 9px left of its nonclipping inner flex preview via CSS
      // margin-left. Keep actual viewport, true control area and clips.
      (b) =>
        inside(b, viewport) &&
        inside(b, controlArea) &&
        clips.every((c) =>
          inside(b, c.box, c.x !== "visible", c.y !== "visible"),
        ),
    );
    const clearOfMap = previewBox.bottom <= map.top + epsilon;
    return {
      text: h.textContent,
      heading,
      titleBox,
      previewBox,
      controlArea,
      pageHeader,
      viewport,
      lines,
      clips,
      controls,
      map,
      scrollWidth: h.scrollWidth,
      clientWidth: h.clientWidth,
      scrollHeight: h.scrollHeight,
      clientHeight: h.clientHeight,
      visible,
      controlsVisible,
      clearOfMap,
    };
  });
  const focus = center(
    (await net(page)
      .getByRole("button", { name: expected, exact: true })
      .boundingBox())!,
  );
  const city = center(
    (await net(page)
      .getByRole("button", { name: "Stadt Kulmbach", exact: true })
      .boundingBox())!,
  );
  return {
    geometry,
    focus,
    city,
    distance: Math.hypot(city.x - focus.x, city.y - focus.y),
  };
}

test("Actual app: selected full title unobscured in desktop assets selection and after public wheel zoom", async ({
  page,
}) => {
  expect(atlas.profile(id).short).toBe(expected);
  await page.setViewportSize({ width: 1264, height: 585 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.evaluate(() => document.fonts.ready);
  await choose(page, expected);
  await show(page, "Vermögen");
  await settled(page);
  const opening = await snapshot(page);
  // Public native Chromium wheel, anchored at the actual selected symbol.
  await zoom(page, "in", opening.focus);
  await settled(page);
  const near = await snapshot(page);
  await zoom(page, "in", near.focus);
  await settled(page);
  const nearer = await snapshot(page);
  const proof = {
    project: test.info().project.name,
    expected,
    opening,
    near,
    nearer,
  };
  console.log("ATLAS_KULMBACH_APP_HEADER " + JSON.stringify(proof));
  for (const { geometry: g } of [opening, near, nearer]) {
    expect(
      normal(g.text || ""),
      "full selected title, ignoring only whitespace/hyphenation",
    ).toBe(normal(expected));
    expect(
      g.visible,
      "actual glyph rectangles unobscured within viewport and clipping ancestors",
    ).toBe(true);
    expect(
      g.controlsVisible,
      "header controls within actual usable desktop control area",
    ).toBe(true);
    expect(g.clearOfMap, "heading does not overlap map").toBe(true);
    expect(
      g.scrollWidth - g.clientWidth,
      "no horizontal title overflow",
    ).toBeLessThanOrEqual(1);
    expect(
      g.scrollHeight - g.clientHeight,
      "no vertical title overflow",
    ).toBeLessThanOrEqual(1);
  }
  expect(
    near.distance,
    "public wheel changes actual selected-to-neighbor geometry",
  ).toBeGreaterThan(opening.distance * 1.1);
  expect(
    nearer.distance,
    "second public wheel actually zooms further",
  ).toBeGreaterThan(near.distance * 1.1);
});
