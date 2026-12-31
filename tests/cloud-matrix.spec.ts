import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { back, choose, settled, show } from "./controls.ts";
import type {} from "./cloud-matrix-entry.ts";

type View = "direct" | "influence" | "assets";
type Sealed = {
  focus: string;
  view: View;
  members: number;
  relationships: number;
  memberIds: string[];
  lineIds: string[];
};
const sealed = JSON.parse(
  readFileSync("docs/research/qa-216/representative-ec99.json", "utf8"),
).nets as Sealed[];
const cases = [
  ["SVB", "svb", "direct"],
  ["SVWL", "svwl", "direct"],
  ["SVWL", "svwl", "assets"],
  ["SVBW", "svbw", "influence"],
  ["SVBW", "svbw", "assets"],
  ["SGVHT", "sgvht", "assets"],
  ["Helaba", "helaba", "direct"],
] as const;
let html: string;
test.beforeAll(async () => {
  const { outputFiles } = await build({
    entryPoints: ["tests/cloud-matrix-entry.ts", "src/style.css"],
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
  html = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${content(".css")}</style><div id="root"></div><script>${content(".js")}</script></html>`;
});
test.beforeEach(async ({ page }, info) => {
  test.setTimeout(300_000);
  await page.route("http://localhost:3000/", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  await page.setViewportSize(
    info.project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://localhost:3000/");
  await page.evaluate(async () => {
    await document.fonts.load("500 12px Plex");
    await document.fonts.load("400 11px Plex");
  });
});
const snapshot = (page: Page, id: string, scan = false) =>
  page.evaluate(({ id, scan }) => window.cloudMatrix(id, scan), { id, scan });
type Opening = Awaited<ReturnType<typeof snapshot>>["opening"];
const json = (x: unknown) =>
  JSON.stringify(x, (_, v) => (typeof v === "bigint" ? v + "n" : v));
const assertIds = (opening: Opening, expected: Sealed) => {
  expect(opening.focus).toBe(expected.focus);
  expect(opening.members.map((p) => p.id).sort()).toEqual(
    [...expected.memberIds].sort(),
  );
  expect(opening.lines.map((l) => l.id).sort()).toEqual(
    [...expected.lineIds].sort(),
  );
  expect(
    opening.members.filter(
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
  expect(opening.lines.filter((l) => !l.painted || l.residual < 1)).toEqual([]);
  expect(opening.selectedName?.length).toBeGreaterThan(0);
};
const sameOpening = (a: Opening, b: Opening) => {
  expect(b.focus).toBe(a.focus);
  expect(b.cloud).toBe(a.cloud);
  expect(b.screen).toEqual(a.screen);
  expect(b.members.map((p) => p.id)).toEqual(a.members.map((p) => p.id));
  for (const [i, p] of b.members.entries()) {
    const { x, y, ...other } = p,
      { x: wasX, y: wasY, ...was } = a.members[i];
    expect(other).toEqual(was);
    expect(Math.hypot(x - wasX, y - wasY)).toBeLessThanOrEqual(1e-6);
  }
  expect(b.headingEvidence.headings.map((h) => h.text)).toEqual(
    a.headingEvidence.headings.map((h) => h.text),
  );
  expect(b.selectedName).toEqual(a.selectedName);
};
for (const [name, id, view] of cases) {
  test("Actual cloud matrix " + id + " " + view, async ({ page }, info) => {
    const expected = sealed.find((n) => n.focus === id && n.view === view)!;
    expect(expected).toBeDefined();
    await choose(page, name);
    if (view !== "direct")
      await show(page, view === "assets" ? "Vermögen" : "Einfluss");
    page.on("console", (m) => {
      if (m.text().startsWith("ATLAS_UNION_PROGRESS")) console.log(m.text());
    });
    const result = await snapshot(page, id, true);
    await info.attach("full opening and union", {
      contentType: "application/json",
      body: json(result),
    });
    console.log(
      "ATLAS_MATRIX_RESULT",
      json({
        project: info.project.name,
        id,
        view,
        cloud: result.opening.cloud,
        members: result.opening.members.length,
        lines: result.opening.lines.length,
        poses: result.poses,
        targets: result.targets,
        missing: result.missing,
        minResidual: Math.min(...result.opening.lines.map((l) => l.residual)),
        headings: result.opening.headingEvidence.headings.map((h) => h.text),
      }),
    );
    assertIds(result.opening, expected);
    if (result.opening.cloud) {
      expect(result.missing.members).toEqual([]);
      expect(result.missing.lines).toEqual([]);
      expect(result.coveredMembers.sort()).toEqual(
        [...expected.memberIds].sort(),
      );
      expect(result.coveredLines.sort()).toEqual([...expected.lineIds].sort());
      // An actual public tap on one painted collapsed star must select it even
      // in a calculated view, then actual Back restores the same opening.
      const saved = (await snapshot(page, id)).opening;
      const at = saved.members.filter(
        (p) =>
          !p.symbol &&
          p.x > 30 &&
          p.x < saved.screen.width - 30 &&
          p.y > 30 &&
          p.y < saved.screen.height - saved.screen.foot - 30,
      )[0];
      expect(at).toBeDefined();
      const bounds = (await page.locator(".viewport").boundingBox())!;
      const scale = bounds.width / saved.screen.width;
      const x = bounds.x + at.x * scale,
        y = bounds.y + at.y * scale;
      if (info.project.name === "Desktop") await page.mouse.click(x, y);
      else await page.touchscreen.tap(x, y);
      await settled(page);
      const selected = (await snapshot(page, at.id)).opening;
      expect(selected.focus).toBe(at.id);
      await back(page).click();
      await settled(page);
      const returned = (await snapshot(page, id)).opening;
      await info.attach("actual public Back", {
        contentType: "application/json",
        body: json({ saved, selected: selected.focus, returned }),
      });
      sameOpening(saved, returned);
    }
  });
}
const captions = (o: Opening) => {
  expect(o.headingEvidence.outside).toEqual([]);
  expect(o.headingEvidence.conflicts).toEqual([]);
  expect(o.headingEvidence.painted.filter((h) => !h.yes)).toEqual([]);
};
test("Actual SVB captions and header Desktop", async ({ page }, info) => {
  await choose(page, "SVB");
  const o = (await snapshot(page, "svb")).opening;
  await info.attach("actual SVB captions", {
    contentType: "application/json",
    body: json(o),
  });
  console.log(
    "ATLAS_CAPTIONS",
    json({
      project: info.project.name,
      focus: "svb",
      cloud: o.cloud,
      heading: o.headingEvidence,
    }),
  );
  captions(o);
});
test("Actual SVWL captions mobile rotation and physical return", async ({
  page,
}, info) => {
  await choose(page, "SVWL");
  const initial = (await snapshot(page, "svwl")).opening;
  captions(initial);
  expect(initial.headingEvidence.headings.map((h) => h.text)).toContain(
    "28 Zweckverbände",
  );
  expect(initial.headingEvidence.headings.map((h) => h.text)).toContain(
    "15 Städte",
  );
  expect(initial.nameIntrusions).toEqual([]);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.height, height: size.width });
  await settled(page);
  const turned = (await snapshot(page, "svwl")).opening;
  captions(turned);
  await page.setViewportSize(size);
  await settled(page);
  const restored = (await snapshot(page, "svwl")).opening;
  captions(restored);
  sameOpening(initial, restored);
  await choose(page, "SVN");
  await back(page).click();
  await settled(page);
  const returned = (await snapshot(page, "svwl")).opening;
  captions(returned);
  sameOpening(restored, returned);
  await info.attach("actual captions rotate and Back", {
    contentType: "application/json",
    body: json({ initial, turned, restored, returned }),
  });
  console.log(
    "ATLAS_CAPTIONS",
    json({
      project: info.project.name,
      focus: "svwl",
      initial: initial.headingEvidence,
      turned: turned.headingEvidence,
      restored: restored.headingEvidence,
      returned: returned.headingEvidence,
    }),
  );
});
