import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { back, choose, settled, show } from "./controls.ts";
import type {} from "./ordinary-pixel-entry.ts";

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
    entryPoints: ["tests/ordinary-pixel-entry.ts", "src/style.css"],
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

test("SVBW direct cloud to ordinary influence and reverse exact legacy cover", async ({
  page,
}, info) => {
  const expected = sealed.find(
    (n) => n.focus === "svbw" && n.view === "influence",
  )!;
  await choose(page, "SVBW");
  const direct = (await snapshot(page, "svbw")).opening;
  expect(direct.cloud).toBe(true);
  await show(page, "Einfluss");
  const first = (await snapshot(page, "svbw")).opening;
  await info.attach("ordinary first", {
    contentType: "application/json",
    body: json(first),
  });
  expect(first.cloud).toBe(false);
  expect(first.screen.foot).toBe(28);
  const selected = first.members.find((p) => p.id === "svbw")!;
  expect(selected.y).toBeCloseTo(first.screen.height / 2, 9);
  const wiesental = first.members.find((p) => p.id === "sparkasse-wiesental")!;
  expect(wiesental.name).toEqual(["Sparkasse", "Wiesental"]);
  expect(
    first.labels.find((l) => l.id === "sparkasse-wiesental")?.top,
  ).toBeGreaterThanOrEqual(0);
  await show(page, "Unmittelbar");
  const returned = (await snapshot(page, "svbw")).opening;
  await info.attach("reverse cloud", {
    contentType: "application/json",
    body: json({ direct, returned }),
  });
  sameOpening(direct, returned);
  expect(returned.camera).toEqual(direct.camera);
  expect(returned.labels).toEqual(direct.labels);
  expect(returned.lines).toEqual(direct.lines);
  expect(returned.headingEvidence).toEqual(direct.headingEvidence);
  await show(page, "Einfluss");
  const again = (await snapshot(page, "svbw")).opening;
  sameOpening(first, again);
  expect(again.labels).toEqual(first.labels);
  expect(again.lines).toEqual(first.lines);
  const actual = await page.evaluate(() => window.ordinaryAudit("svbw"));
  await info.attach("ordinary actual pixel audit", {
    contentType: "application/json",
    body: json(actual),
  });
  expect(actual.opening.members.map((p) => p.id).sort()).toEqual(
    [...expected.memberIds].sort(),
  );
  expect(actual.opening.lines.map((l) => l.id).sort()).toEqual(
    [...expected.lineIds].sort(),
  );
  expect(
    actual.opening.members.filter(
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
  expect(
    actual.pixels.filter((p) => !p.uniqueSurviving).map((p) => p.id),
  ).toEqual([]);
  expect(actual.missing.members).toEqual([]);
  expect(actual.missing.lines).toEqual([]);
});
