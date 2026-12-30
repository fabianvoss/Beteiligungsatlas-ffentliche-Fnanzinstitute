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

test("Measured Sparkasse OEV tangent becomes its existing clear star without losing anything", async ({
  page,
}) => {
  const result = await page.evaluate(
    async (screen) =>
      (await window.openMap(screen)).denseWayStarProbe(
        "sparkasse-vorderpfalz",
        "oev-online-dienste",
      ),
    screen(page),
  );
  console.log("TANGENT_WAY " + JSON.stringify(result));
  expect(result.memberCount).toBe(19);
  expect(result.ordered).toHaveLength(29);
  expect(result.baseline.members.find((m) => m.id === "sv-leben")?.symbol).toBe(
    true,
  );
  expect(result.opening.members.find((m) => m.id === "sv-leben")?.symbol).toBe(
    false,
  );
  expect(result.opening.lineStarReservations).toEqual(["sv-leben"]);
  expect(result.opening.members).toHaveLength(19);
  expect(result.opening.lineAudit).toHaveLength(29);
  expect(
    result.opening.members.find((m) => m.id === "sv-leben")?.name,
  ).toBeUndefined();
  for (const id of [
    "step vkb bayern-versicherung-leben",
    "step sv-holding-stuttgart bsoe",
  ]) {
    const quote = result.opening.lineAudit.find((l) => l.id === id);
    expect(quote?.figure, id).toBe(true);
    expect(quote?.painted, id).toBe(true);
  }
  const oldFigures = result.baseline.lineAudit.filter((l) => l.figure);
  for (const old of oldFigures) {
    const next = result.opening.lineAudit.find((l) => l.id === old.id);
    expect(next?.figure, old.id).toBe(true);
    expect(next?.value, old.id).toBe(old.value);
    expect(next?.box, old.id).toEqual(old.box);
  }
  for (const old of result.baseline.members)
    if (old.name)
      expect(
        result.opening.members.find((m) => m.id === old.id)?.name,
        old.id,
      ).toEqual(old.name);
  // Only an actual measured no-slot value at the fixed existing geometry and
  // final Board reservations may defer. All other errors remain failures.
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
  expect(result.opening.camera).toEqual(result.baseline.camera);
  expect(result.opening.layout).toEqual(result.baseline.layout);
  expect(result.nearNames).toHaveLength(19);
  expect(result.nearFigures).toHaveLength(29);
  expect(result.nearGeometry).toEqual(result.opening.layout);
  expect(result.nearGeometryAfter).toEqual(result.opening.layout);
  expect(result.oldTargetLoss).toEqual([]);
  expect(result.reopened).toEqual(result.opening);
  expect(result.restored).toEqual(result.opening);
});
test("Actual strict-point ZV OEV chord stays unaltered and genuinely RED", async ({
  page,
}) => {
  const result = await page.evaluate(
    async (screen) =>
      (await window.openMap(screen)).denseWayStarProbe(
        "zv-sparkasse-vorderpfalz",
        "oev-online-dienste",
      ),
    screen(page),
  );
  console.log("TANGENT_STRICT_CONTROL " + JSON.stringify(result));
  expect(result.memberCount).toBe(20);
  expect(result.ordered).toHaveLength(30);
  expect(result.opening).toEqual(result.baseline);
  expect(result.opening.lineStarReservations).toEqual([]);
  expect(
    result.opening.members.find((m) => m.id === "provinzial-versicherung")
      ?.symbol,
  ).toBe(true);
  expect(result.opening.errors).toContain(
    "foreign station on step sv-gebaeude oev-online-dienste:provinzial-versicherung",
  );
  expect(result.nearNames).toHaveLength(20);
  expect(result.nearFigures).toHaveLength(30);
  expect(result.oldTargetLoss).toEqual([]);
  expect(result.reopened).toEqual(result.opening);
  expect(result.restored).toEqual(result.opening);
});
