import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { atlas } from "../src/model.ts";
import type { Part, View } from "./all-nets.tsx";
import { phone } from "./controls.ts";
import { closeUpZoomLimit, stressCount } from "./graphs.ts";
import { sampleWayIds, waySurvey } from "./stock.ts";

test.describe.configure({ mode: "parallel" });

const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
});

/** The room the map has in the browser on the owner's phone and laptop. */
const graphDigest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
const screen = (page: Page) => ({
  ...(phone(page) ? { width: 393, height: 566 } : { width: 1264, height: 418 }),
  graphDigest,
});

test("Prospective measured local pair clears the real ZV OEV opening without losing old values or targets", async ({
  page,
}) => {
  const result = await page.evaluate(
    async (screen) =>
      (await window.openMap(screen)).denseWayStarProbe(
        "zv-sparkasse-vorderpfalz",
        "oev-online-dienste",
        true,
      ),
    screen(page),
  );
  console.log("ZV_PROSPECTIVE " + JSON.stringify(result));
  expect(result.memberCount).toBe(20);
  expect(result.ordered).toHaveLength(30);
  expect(result.prospectiveProof?.cacheUsed).toBe(true);
  expect(new Set(result.prospectiveProof?.moved)).toEqual(
    new Set(["sv-gebaeude", "provinzial-versicherung"]),
  );
  expect(result.baseline.errors).toContain(
    "foreign station on step sv-gebaeude oev-online-dienste:provinzial-versicherung",
  );
  expect(result.baseline.errors).toContain(
    "foreign station on step provinzial-holding provinzial-next:sv-gebaeude",
  );
  expect(result.opening.members).toHaveLength(20);
  expect(result.opening.lineAudit).toHaveLength(30);
  expect(result.opening.lineStarReservations).toEqual([]);
  expect(
    result.opening.members.find((m) => m.id === "sv-gebaeude")?.symbol,
  ).toBe(true);
  expect(
    result.opening.members.find((m) => m.id === "provinzial-versicherung")
      ?.symbol,
  ).toBe(true);
  expect(result.opening.camera).toEqual(result.baseline.camera);
  expect(result.opening.layout.box).toEqual(result.baseline.layout.box);
  expect(result.opening.layout.middle).toEqual(result.baseline.layout.middle);
  expect(result.opening.layout.k0).toBe(result.baseline.layout.k0);
  expect(result.opening.crossings).toBe(result.baseline.crossings);
  const oldFigures = result.baseline.lineAudit.filter((l) => l.figure);
  expect(oldFigures).toHaveLength(24);
  for (const old of oldFigures) {
    const next = result.opening.lineAudit.find((l) => l.id === old.id);
    expect(next?.figure, old.id).toBe(true);
    expect(next?.value, old.id).toBe(old.value);
  }
  for (const old of result.baseline.members)
    if (old.name)
      expect(
        result.opening.members.find((m) => m.id === old.id)?.name,
        old.id,
      ).toEqual(old.name);
  for (const old of result.baseline.members) {
    const next = result.opening.members.find((m) => m.id === old.id);
    expect(next?.x, old.id).toBeCloseTo(old.x!, 8);
    if (!result.prospectiveProof?.moved.includes(old.id))
      expect(next?.y, old.id).toBeCloseTo(old.y!, 8);
    if (old.symbol) expect(next?.symbol, old.id).toBe(true);
  }
  expect(result.oldTargetLoss).toEqual([]);
  const legitimate = new Set(
    result.opening.slotAudit
      .filter((s) => s.slots.length === 9 && !s.freeSlots.length)
      .map((s) => "exact figure:" + s.id),
  );
  expect(
    result.opening.slotAudit.filter(
      (s) => s.slots.length !== 9 || s.freeSlots.length,
    ),
  ).toEqual([]);
  expect(result.opening.errors.filter((e) => !legitimate.has(e))).toEqual([]);
  expect(
    Math.min(...result.opening.lineAudit.map((l) => l.length!)),
  ).toBeGreaterThanOrEqual(
    Math.min(...result.baseline.lineAudit.map((l) => l.length!)) - 1e-6,
  );
  expect(result.nearNames).toHaveLength(20);
  expect(result.nearFigures).toHaveLength(30);
  expect(result.nearGeometry).toEqual(result.opening.layout);
  expect(result.nearGeometryAfter).toEqual(result.opening.layout);
  expect(result.reopened).toEqual(result.opening);
  expect(result.restored).toEqual(result.opening);
});
