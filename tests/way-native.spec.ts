import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { atlas } from "../src/model.ts";
import { stepLines } from "../src/surroundings.ts";
import {
  back,
  choose,
  link,
  net,
  settled,
  show,
  wayResult,
  phone,
} from "./controls.ts";
import type {} from "./way-native-observer.ts";
import type { WayStep } from "../src/views.ts";
import {
  archivedOevWay,
  associationWayRisks,
  hasArchivedWayRelationships,
  legacyAssociationRules,
  originalWaySteps,
} from "./association-way-risks.ts";

const apps = new Map<boolean, Promise<string>>();
function appUrl(legacy: boolean) {
  const cached = apps.get(legacy);
  if (cached) return cached;
  const app = (async () => {
    const dir = await mkdtemp(join(tmpdir(), "atlas-way-native-"));
    const { outputFiles } = await build({
      entryPoints: ["tests/way-native-entry.ts", "src/style.css"],
      outdir: dir,
      bundle: true,
      write: false,
      format: "iife",
      target: "es2022",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: legacy ? [legacyAssociationRules] : [],
    });
    const text = (suffix: string) =>
      outputFiles.find((f) => f.path.endsWith(suffix))!.text;
    const file = join(dir, "index.html");
    await writeFile(
      file,
      `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Beteiligungsgalaxie — Öffentliche Finanzinstitute und ihre Verbindungen</title><link rel="icon" href="data:,"><style>${text(".css")}</style></head><body><div id="root"></div><script>${text(".js")}</script></body></html>`,
    );
    return pathToFileURL(file).href;
  })();
  apps.set(legacy, app);
  return app;
}

async function actualOpen(
  page: Page,
  source: string,
  destination: string,
  phoneHeight = 852,
  legacy = false,
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  if (phone(page))
    await page.setViewportSize({ width: 393, height: phoneHeight });
  await page.goto(await appUrl(legacy));
  await page.evaluate(async () => {
    await document.fonts.load("500 12px Plex");
    await document.fonts.load("400 11px Plex");
  });
  const from = atlas.profile(source).short,
    to = atlas.profile(destination).short;
  await choose(page, from);
  await show(page, "Vermögen");
  await enter(page, from, to);
  return page.evaluate(() => window.nativeWaySnapshot());
}
async function enter(page: Page, from: string, to: string) {
  const quote = link(page, from, to);
  await expect(quote).toHaveCount(1);
  await quote.focus();
  await quote.press("Enter");
  await expect(wayResult(page)).toBeVisible();
  await settled(page);
}
function route(source: string, destination: string) {
  if (!atlas.graph.institutions.some((i) => i.id === source)) return;
  return atlas.assetsNet(source).stakes.find((s) => s.target === destination);
}
const expectedOf = (stake: { steps: WayStep[] }) => ({
  ids: [...new Set(stake.steps.flatMap((s) => [s.from, s.to]))].sort(),
  lines: stepLines(stake.steps).map((l) => l.id),
});
function verifyIdentity(
  opening: Awaited<ReturnType<typeof actualOpen>>,
  source: string,
  destination: string,
  stake: { steps: WayStep[] },
) {
  const expected = expectedOf(stake);
  expect(opening.geometry.focus).toBe(source);
  expect(opening.geometry.destination).toBe(destination);
  expect(opening.geometry.lineIds).toEqual(expected.lines);
  expect(opening.observation.members.map((n) => n.id).sort()).toEqual(
    expected.ids,
  );
  expect(opening.observation.lines.map((l) => l.id).sort()).toEqual(
    [...expected.lines].sort(),
  );
}

test("Native ordinary Saarbrücken → BBS route remains full and readable (8/9)", async ({
  page,
}, info) => {
  const [source, destination] = associationWayRisks.dissolve.original;
  const stake = { steps: originalWaySteps(atlas, source, destination) };
  const expected = expectedOf(stake);
  expect(expected.ids).toHaveLength(8);
  expect(expected.lines).toHaveLength(9);
  const opening = await actualOpen(page, source, destination, 852, true);
  await info.attach("ordinary-opening", {
    body: JSON.stringify(opening),
    contentType: "application/json",
  });
  verifyIdentity(opening, source, destination, stake);
  expect(opening.compact).toBe(false);
  const legacy = await page.evaluate(() => window.nativeOrdinaryGeometry());
  expect(opening.geometry.points).toEqual(legacy.points);
  expect(opening.geometry.box).toEqual(legacy.box);
  expect(opening.geometry.middle).toEqual(legacy.middle);
  expect(legacy.actualZoom).toBeCloseTo(legacy.zoom, 9);
  expect(opening.errors).toEqual([]);
  const missing = opening.observation.members.filter(
    (n) => !n.painted || !n.symbol || !n.hit || !n.name,
  );
  expect(missing).toEqual([]);
  for (const line of opening.expected.lines) {
    const seen = opening.observation.lines.find((l) => l.id === line.id);
    expect(seen?.hit, line.id).toBe(true);
    if (line.quote !== undefined)
      expect(seen?.quote, line.id).toEqual(line.quote);
  }
});

for (const previous of atlas.associationEndpoints ? [true, false] : [true]) {
  const size = previous ? "21/31" : "12/14";
  test(`Native Germersheim → OEV complete iPhone opening (${size}), near identities and Back`, async ({
    page,
  }, info) => {
    test.skip(
      !phone(page),
      "Historical 393px phone regression; two Desktop OEV cases remain in representative.spec.ts",
    );
    const source = "landkreis-germersheim",
      destination = "oev-online-dienste";
    const legacy = previous && Boolean(atlas.associationEndpoints);
    const archived = previous ? archivedOevWay(source) : undefined;
    if (legacy && archived && process.env.ATLAS_REQUIRE_FULL_STOCK !== "1") {
      test.skip(
        !hasArchivedWayRelationships(atlas, archived),
        "Historical route absent; full candidate coverage incomplete",
      );
    }
    const stake = legacy
      ? { steps: originalWaySteps(atlas, source, destination) }
      : route(source, destination);
    test.skip(
      !stake?.steps.length && process.env.ATLAS_REQUIRE_FULL_STOCK !== "1",
      "Historical route absent from current published stock; full candidate coverage incomplete",
    );
    if (!stake?.steps.length) throw Error("Full-stock mandatory route missing");
    const expected = expectedOf(stake);
    expect(expected.ids).toHaveLength(previous ? 21 : 12);
    expect(expected.lines).toHaveLength(previous ? 31 : 14);
    if (archived) {
      expect(stake.steps.map(({ id, from, to }) => ({ id, from, to }))).toEqual(
        archived.steps,
      );
      expect(expected.ids).toEqual([...archived.members].sort());
    }
    test.setTimeout(90_000);
    // The pinned iPhone 15 viewport is 393 × 659; 852 is its device screen.
    // Keep the historical actual map frame (393 × 546), not a larger one.
    const start = Date.now(),
      opening = await actualOpen(page, source, destination, 659, legacy);
    await info.attach("opening", {
      body: JSON.stringify({ opening, elapsedMs: Date.now() - start }),
      contentType: "application/json",
    });
    verifyIdentity(opening, source, destination, stake);
    expect(opening.screen).toMatchObject({
      width: 393,
      height: 546,
      foot: 103,
    });
    expect(opening.errors).toEqual([]);
    const witnesses = opening.observation.lines.flatMap(({ id, at }) =>
      at ? [{ id, at }] : [],
    );
    const observeWitnesses = () =>
      page.evaluate(
        (points) => window.nativeWayLineWitnesses(points),
        witnesses,
      );
    const initial = previous ? [] : await observeWitnesses();
    const sample = initial.find(
      ({ id }) => id === "step vkb bayern-versicherung-leben",
    );
    const tapSample = async () => {
      expect(sample?.hit).toBe(sample?.id);
      expect(sample?.relationship).toBe("vkb-bayern-versicherung-leben");
      const canvas = (await net(page).locator("canvas").first().boundingBox())!;
      await page.touchscreen.tap(
        canvas.x + sample!.at.x,
        canvas.y + sample!.at.y,
      );
      const panel = page.getByRole("dialog");
      const title = panel.getByRole("heading", { level: 2 });
      await expect(title).toContainText(atlas.profile("vkb").short);
      await expect(title).toContainText(
        atlas.profile("bayern-versicherung-leben").short,
      );
      await expect(panel).toContainText("75,00 %");
      await panel
        .getByRole("button", { name: "Schließen", exact: true })
        .click();
      await settled(page);
    };
    if (!previous) {
      expect(initial.every(({ id, hit, stroke }) => hit === id && stroke)).toBe(
        true,
      );
      await tapSample();
    }
    async function compareReturn(
      pose: string,
      snapshot: Awaited<ReturnType<typeof actualOpen>>,
    ) {
      expect(snapshot.geometry).toEqual(opening.geometry);
      expect(snapshot.camera).toEqual(opening.camera);
      if (previous) {
        expect(snapshot.observation).toEqual(opening.observation);
        return [];
      }
      const current = await observeWitnesses();
      await info.attach(pose, {
        body: JSON.stringify({
          initial,
          current,
          opening: opening.observation,
          observed: snapshot.observation,
        }),
        contentType: "application/json",
      });
      expect.soft(current).toEqual(initial);
      const withoutLineWitnesses = ({
        lines,
        ...observation
      }: typeof opening.observation) => ({
        ...observation,
        lines: lines.map(({ at, ...line }) => line),
      });
      expect
        .soft(withoutLineWitnesses(snapshot.observation))
        .toEqual(withoutLineWitnesses(opening.observation));
      expect.soft(snapshot.errors).toEqual([]);
      return current;
    }
    // An actual public tap, Back, leave the way, and reopen through the same quote.
    const station = opening.observation.members.find(
      (n) => n.id !== source && n.id !== destination && n.at,
    )!;
    const canvas = (await net(page).locator("canvas").first().boundingBox())!;
    await page.touchscreen.tap(
      canvas.x + station.at!.x,
      canvas.y + station.at!.y,
    );
    await expect(wayResult(page)).toHaveCount(0);
    await settled(page);
    expect(await page.evaluate(() => window.nativeWayFocus())).toBe(station.id);
    await back(page).click();
    await expect(wayResult(page)).toBeVisible();
    await settled(page);
    const restored = await page.evaluate(() => window.nativeWaySnapshot());
    const restoredWitnesses = await compareReturn("restored", restored);
    if (
      sample &&
      restoredWitnesses.some(
        ({ id, hit }) => id === sample.id && hit === sample.id,
      )
    )
      await tapSample();
    await back(page).click();
    await expect(wayResult(page)).toHaveCount(0);
    await settled(page);
    await enter(
      page,
      atlas.profile(source).short,
      atlas.profile(destination).short,
    );
    const reopened = await page.evaluate(() => window.nativeWaySnapshot());
    await compareReturn("reopened", reopened);
    const near = await page.evaluate(() => window.nativeWayNear());
    await info.attach("near", {
      body: JSON.stringify({ near, elapsedMs: Date.now() - start }),
      contentType: "application/json",
    });
    expect(near.geometry).toEqual(opening.geometry);
    expect(near.pendingMembers).toEqual([]);
    expect(near.pendingLines).toEqual([]);
  });
}
