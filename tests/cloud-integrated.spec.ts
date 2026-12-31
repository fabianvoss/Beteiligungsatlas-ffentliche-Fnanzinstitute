import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import { back, choose, settled, net, fingers } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
import { completeMapName } from "./selected-name.ts";
import type {} from "./cloud-integrated-entry.ts";

for (const [focus, label] of [["svb", "SVB"], ["svwl", "SVWL"]] as const)
test(`Actual BY stock: ${label} opening hit/near/back and ordinary control`, async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const { outputFiles } = await build({
    entryPoints: ["tests/cloud-integrated-entry.ts", "src/style.css"],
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
  await choose(page, label);
  const snapshot = () => page.evaluate(() => window.cloudIntegratedSnapshot());
  const opening = await snapshot();
  expect(opening.focus).toBe(focus);
  const lines = recordedLines(atlas.graph).filter(
    (l) => l.source === focus || l.target === focus,
  );
  expect(lines.length).toBeGreaterThan(5);
  expect(opening.points.map((p) => p.id).sort()).toEqual(
    [
      ...new Set([focus, ...lines.flatMap((l) => [l.source, l.target])]),
    ].sort(),
  );
  await info.attach("opening", {
    contentType: "application/json",
    body: JSON.stringify(opening),
  });
  expect(opening.strokes).toBe(opening.own);
  expect(opening.lineIds.sort()).toEqual(lines.map((l) => l.id).sort());
  expect(opening.paintedLineIds.sort()).toEqual(opening.lineIds);
  for (const point of opening.points) {
    expect(point.painted, point.id).toBe(true);
    expect(point.realX, point.id).toBeGreaterThanOrEqual(1);
    expect(point.realX, point.id).toBeLessThan(opening.screen.width - 1);
    expect(point.realY, point.id).toBeGreaterThanOrEqual(1);
    expect(point.realY, point.id).toBeLessThan(
      opening.screen.height - opening.screen.foot - 1,
    );
    expect(point.hit, point.id).toEqual({ institution: point.id });
    expect(point.exactHit, point.id).toEqual({ institution: point.id });
  }
  const viewport = (await page.locator(".viewport").boundingBox())!;
  if (!opening.cloud) {
    await info.attach("ordinary applicable stock", {contentType:"application/json",body:JSON.stringify({focus,cloud:opening.cloud,points:opening.points.length,strokes:opening.strokes})});
  } else expect(opening.headings.length).toBeGreaterThan(0);
  const star = opening.points
    .filter(p => p.x > viewport.width / 4 && p.x < viewport.width*3/4 && p.y > 40 && p.y < viewport.height-100 && lines.some(l=>l.kind==="Mitgliedschaft" && (l.source===p.id || l.target===p.id)) && p.id!==focus)
    .sort((a,b)=>Number(a.symbol)-Number(b.symbol)||Math.abs(a.x-viewport.width/2)-Math.abs(b.x-viewport.width/2))[0];
  expect(star).toBeDefined();
  const tap = (x: number, y: number) =>
    info.project.name === "Desktop"
      ? page.mouse.click(x, y)
      : page.touchscreen.tap(x, y);
  await tap(viewport.x + star.x, viewport.y + star.y);
  await settled(page);
  expect((await snapshot()).focus).toBe(star.id);
  await back(page).click();
  await settled(page);
  expect((await snapshot()).camera).toEqual(opening.camera);
  const x = viewport.x + star.x,
    y = viewport.y + star.y;
  if (info.project.name === "Desktop") {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -2200);
  } else {
    const touch = await fingers(page, net(page), y);
    const spread = Math.min(100, x - 2, page.viewportSize()!.width - x - 2);
    await touch("touchStart", x - 2, x + 2);
    await touch("touchMove", x - spread, x + spread);
    await touch("touchEnd");
  }
  await settled(page);
  const closeup = await snapshot();
  await info.attach("closeup", {
    contentType: "application/json",
    body: JSON.stringify({ star, closeup }),
  });
  const near = closeup.points.find((p) => p.id === star.id);
  expect(near?.symbol).toBe(true);
  expect(near?.name?.length).toBeGreaterThan(0);
  expect(near?.namePainted).toBe(true);
  expect(
    completeMapName(
      near!.name!,
      atlas.graph.institutions.find((i) => i.id === star.id)!.short,
    ),
  ).toBe(true);
  expect(near?.painted).toBe(true);
  const relation = closeup.nearLines.find(
    (line) => line.neighbor === star.id && line.hit === line.id,
  );
  expect(relation).toBeDefined();
  const exact = lines.find((l) => l.id === relation!.id)!;
  const quote = net(page).getByRole("button", {
    name: exact.name,
    exact: true,
  });
  await expect(quote).toHaveCount(1);
  const box = (await quote.boundingBox())!;
  await tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole("dialog")).toContainText("Mitgliedschaft");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Schließen" })
    .click();
  await settled(page);
  await tap(viewport.x + near!.x, viewport.y + near!.y);
  await settled(page);
  expect((await snapshot()).focus).toBe(star.id);
  await back(page).click();
  await settled(page);
  const returned = await snapshot();
  expect(returned.focus).toBe(focus);
  await info.attach("returned", {
    contentType: "application/json",
    body: JSON.stringify(returned),
  });
  // The actual displayed frame must return, not merely an exact arithmetic representation of zoom.
  expect(returned.camera.x).toBe(closeup.camera.x);
  expect(returned.camera.y).toBe(closeup.camera.y);
  expect(Math.abs(returned.camera.k - closeup.camera.k)).toBeLessThanOrEqual(
    Number.EPSILON * Math.max(returned.camera.k, closeup.camera.k),
  );
  const compare = (a: typeof near, b: typeof near) => {
    expect(a).toBeDefined();
    expect(b).toBeDefined();
    const { realX: x, realY: y, ...shown } = a!;
    const { realX: bx, realY: by, ...other } = b!;
    expect(shown).toEqual(other);
    expect(Math.hypot(x - bx, y - by)).toBeLessThanOrEqual(1e-6);
  };
  expect(returned.points.map((p) => p.id)).toEqual(
    closeup.points.map((p) => p.id),
  );
  for (const [i, p] of returned.points.entries()) compare(p, closeup.points[i]);
  expect(returned.nearLines).toEqual(closeup.nearLines);
  expect(returned.headings).toEqual(closeup.headings);
  compare(
    returned.points.find((p) => p.id === star.id),
    near,
  );
  await choose(page, "Sparkasse Saarbrücken");
  const ordinary = await snapshot();
  expect(ordinary.focus).toBe("sparkasse-saarbruecken");
  expect(ordinary.cloud).toBe(false);
  expect(ordinary.points.every((p) => p.symbol && p.name?.length)).toBe(true);
  expect(ordinary.strokes).toBe(ordinary.own);
  await choose(page, "SVN");
  const svn = await snapshot();
  expect(svn.focus).toBe("svn");
  expect(svn.cloud).toBe(false);
  await info.attach("svn", {
    contentType: "application/json",
    body: JSON.stringify(svn),
  });
  const svnLines = recordedLines(atlas.graph).filter(
    (l) => l.source === "svn" || l.target === "svn",
  );
  expect(svn.points.map((p) => p.id).sort()).toEqual(
    [
      ...new Set(["svn", ...svnLines.flatMap((l) => [l.source, l.target])]),
    ].sort(),
  );
  expect(
    svn.points.every(
      (p) =>
        p.painted &&
        p.exactHit &&
        "institution" in p.exactHit &&
        p.exactHit.institution === p.id,
    ),
  ).toBe(true);
  expect(svn.points.find((p) => p.id === "svn")?.namePainted).toBe(true);
  // The separate sealed direct/SVN representative case verifies the common
  // rule for omitted names via actual zoom/pan, not simultaneous names.
  expect(svn.strokes).toBe(svn.own);
  await info.attach("Stichprobe", {
    contentType: "application/json",
    body: JSON.stringify({
      opening: {
        focus: opening.focus,
        points: opening.points.length,
        strokes: opening.strokes,
        headings: opening.headings,
      },
      near,
      relation,
      ordinary: {
        focus: ordinary.focus,
        points: ordinary.points.length,
        strokes: ordinary.strokes,
      },
    }),
  });
});
