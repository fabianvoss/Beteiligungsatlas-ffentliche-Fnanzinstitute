import { test, expect, type Locator } from "@playwright/test";
import { build } from "esbuild";
import { isolatedSkyComparison, qualifiedSkyHub } from "./sky-hub-proof.ts";
import { fingers, phone, settled, wholeNet, zoom } from "./controls.ts";
import { pathToFileURL } from "node:url";
import { atlas } from "../src/model.ts";
import { seatDirection } from "../src/seat-anchor.ts";
import { separate, sky } from "../src/sky.ts";
import { gap } from "../src/point.ts";

import { renderHistoricalAtlas } from "./render.ts";

test("Suche, Trägerschaft, Originalbelege und Niedersachsen", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith("http")) requests.push(req.url());
  });
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog", { name: "Datenblatt" });
  const detail = page.getByRole("dialog", { name: "Detailansicht" });
  for (const term of ["NORD/LB", "Norddeutsche Landesbank"]) {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    await expect(panel).toContainText("Magdeburg");
    await expect(panel).toContainText("Geschäftsbank");
    await panel.getByText("Mehr", { exact: true }).click();
    await expect(
      panel
        .getByRole("definition")
        .filter({ hasText: /^Rechtsfähige Anstalt des öffentlichen Rechts$/ }),
    ).toBeVisible();
    await expect(panel).toContainText("Staatsvertrag");
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const owners = panel.getByRole("region", { name: "Eigentümer" });
  const allOwners = owners.getByRole("button", {
    name: /^Alle Eigentümer (als Liste|anzeigen)$/,
  });
  await allOwners.click();
  await expect(owners).toContainText("48,99 %");
  await expect(owners).not.toContainText("58,11 %");
  await panel.getByRole("button", { name: "Zurück", exact: true }).click();
  await panel.getByText("Mehr", { exact: true }).click();
  await expect(
    panel.getByText("3.182.164.975,31 €", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    panel.getByText("Niedersachsen gesamt", { exact: true }).first(),
  ).toBeVisible();
  await expect(panel).toContainText("1.849.164.975,90");
  await expect(panel).toContainText("58,11 %");
  await panel.getByText(/^Nachweise \d+ Quellen/).click();
  const published = panel.getByRole("region", {
    name: "Niedersachsen gesamt · veröffentlichte Quote",
  });
  const breakdown = panel.getByRole("region", {
    name: "Niedersachsen gesamt · Aufgliederung",
  });
  const reports = published.getByRole("button", { name: /Geschäftsbericht/i });
  await reports.first().click();
  await expect(
    panel.getByRole("link", { name: /Geschäftsbericht/i }).first(),
  ).toHaveAttribute("href", /#page=14/);
  await panel.getByRole("button", { name: "Zurück", exact: true }).click();
  for (let i = 1; i <= 9; i++)
    await expect(
      breakdown.getByText(new RegExp("^Anm\\. " + i + "(?:$| ·)")).first(),
    ).toBeVisible();
  await panel.getByText(/^Nachweise \d+ Quellen/).click();
  await allOwners.click();
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    await owners
      .getByRole("button", { name: "Beziehung zu " + name + " ·" })
      .click();
    await expect(detail).toContainText(name);
    await detail.getByRole("button", { name: "Besonderheiten" }).click();
    await detail.getByText("Nachweise zur Trägerschaft").click();
    await detail.getByText("Nachweise zur Kapitalbeteiligung").click();
    await expect(detail.getByText(/§ 2 Abs. 1/).first()).toBeVisible();
    await expect(detail.getByText(/§ 3 Abs. 1/).first()).toBeVisible();
    await expect(detail.getByRole("link").first()).toHaveAttribute(
      "href",
      /Satzung.pdf/,
    );
    if (name.startsWith("FIDES"))
      await expect(detail).toContainText(
        "Weisungsrechte und weitere Vertragsinhalte sind nicht belegt",
      );
    await detail.getByRole("button", { name: "Schließen" }).click();
  }
  await panel.getByRole("button", { name: "Schließen" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (!process.env.ATLAS_URL) expect(requests).toEqual([]);
});

test("Das Netz zeigt alle gerichteten Kapitalbeteiligungen ohne Gruppierung", async ({
  page,
}) => {
  await renderHistoricalAtlas(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const dialog = page.getByRole("dialog");
  await expect(graph).toBeVisible();
  const links = graph.getByRole("button", { name: /→ NORD\/LB/ });
  await expect(links).toHaveCount(8);
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", {
      name: new RegExp("^" + name + " →"),
    });
    await expect(node).toBeInViewport({ ratio: 0.99 });
    await node.click({ timeout: 3000 });
    await expect(dialog).toContainText(name);
    await dialog.getByRole("button", { name: "Besonderheiten" }).click();
    await expect(dialog).toContainText("Stammkapital");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
});

test("Vom NORD/LB-Profil zurück in den Himmel und zu den Beteiligten", async ({
  page,
}) => {
  await renderHistoricalAtlas(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const dialog = page.getByRole("dialog");
  await expect(graph).toBeVisible();
  await graph.getByRole("button", { name: "NORD/LB", exact: true }).click();
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(dialog).toContainText("Magdeburg");
  await page.keyboard.press("Escape");
  await zoom(page, "in");
  await wholeNet(page);
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", { name, exact: true });
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toHaveCount(0);
    // Finish the return to the overview before clicking a moving target.
    await settled(page);
    await node.click();
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/Niedersachsen gesamt/)).toHaveCount(0);
    await wholeNet(page);
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("searchbox").press("Enter");
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await wholeNet(page);
  }
});

test("Ohne Suche vom Land über die NORD/LB zur HanBG und zurück", async ({
  page,
}) => {
  await renderHistoricalAtlas(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = (name: string) =>
    graph.getByRole("button", { name, exact: true });
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const panel = page.getByRole("dialog");
  await expect(preview).toHaveCount(0);
  const land = node("Land Niedersachsen");
  await expect(land).toBeInViewport();
  async function position(node: Locator) {
    await settled(page);
    const box = (await node.boundingBox())!;
    const viewport = (await graph.boundingBox())!;
    return [
      box.x + box.width / 2 - viewport.x - viewport.width / 2,
      box.y + box.height / 2 - viewport.y - viewport.height / 2,
    ].map((value) => Math.round(value) || 0);
  }
  const start = await position(land);
  await land.click();
  await expect(preview).toContainText("Land Niedersachsen");
  const bank = node("NORD/LB");
  await bank.click();
  await expect(preview).toContainText("NORD/LB");
  await expect(
    graph.getByRole("button", { name: /Land Niedersachsen → NORD\/LB/ }),
  ).toBeVisible();
  await zoom(page, "out");
  const hanbg = node("HanBG");
  const previous = await position(hanbg);
  await hanbg.click();
  await expect(preview).toContainText("HanBG");
  await expect(panel).toHaveCount(0);
  await expect(
    graph.getByRole("button", { name: /HanBG → NORD\/LB/ }),
  ).toBeVisible();
  await expect.poll(() => position(hanbg)).toEqual([0, 0]);
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Hannoversche Beteiligungsgesellschaft");
  await expect(
    panel.getByRole("heading", { name: "HanBG", exact: true }),
  ).toBeVisible();
  await expect(panel).toContainText("Gesellschaft");
  await expect(panel).toContainText("Beteiligungen");
  await expect(panel).toContainText("48,99 %");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(preview).toContainText("HanBG");
  expect(await position(hanbg)).toEqual([0, 0]);
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(preview).toContainText("NORD/LB");
  await expect.poll(() => position(hanbg)).toEqual(previous);
  await wholeNet(page);
  await expect(preview).toHaveCount(0);
  await expect.poll(() => position(land)).toEqual(start);
});

test("Verschieben und Zoomen per Maus und Touch mit Rückkehr zur Gesamtansicht", async ({
  page,
}, info) => {
  await renderHistoricalAtlas(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = graph.getByRole("button", { name: "NORD/LB", exact: true });
  await expect(node).toBeVisible();
  const box = (await graph.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const offset = async () => {
    await settled(page);
    const rect = (await node.boundingBox())!;
    return Math.round(rect.x + rect.width / 2 - x) || 0;
  };
  const mobile = !!info.project.use.hasTouch;
  if (mobile) {
    const touch = await fingers(page, graph, y);
    await touch("touchStart", x - 80);
    await touch("touchMove", x - 40);
    await touch("touchEnd");
    await expect.poll(offset).toBe(40);
    await touch("touchStart", x - 40, x + 40);
    await touch("touchMove", x - 160, x + 160);
    await touch("touchEnd");
  } else {
    await page.mouse.move(x - 100, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y);
    await page.mouse.up();
    await expect.poll(offset).toBe(40);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -700);
  }
  // From so close, only the middle of the net is in the picture.
  await expect(node).toBeVisible();
  await expect(graph.getByText("HanBG", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const reset = page.getByRole("button", { name: "Gesamtansicht" });
  if (mobile) await reset.tap();
  else await reset.click();
  await expect(graph.getByText("48,99 %")).toBeVisible();
  await expect.poll(offset).toBe(0);
  if (mobile) {
    await node.tap();
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toContainText("NORD/LB");
  }
});

test("Aus der Nähe sind alle gleich groß, aus der Ferne treten Knotenpunkte hervor", async ({
  page,
}, info) => {
  // The pixel check can build and open a second page with the map.
  test.setTimeout(75_000);
  await renderHistoricalAtlas(page);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const institutions = graph.locator('button[aria-pressed="false"]');
  await expect(institutions).toHaveCount(9);
  const sizes = await institutions.evaluateAll((buttons) =>
    buttons.map((button) => {
      const { width, height } = button.getBoundingClientRect();
      return [width, height].map(Math.round);
    }),
  );
  for (const size of sizes) expect(size).toEqual(sizes[0]);
  await expect(graph.locator(".point")).toHaveCount(0);
  await page.getByRole("searchbox").press("Enter");
  await expect(institutions).toHaveCount(9);
  const atlasUrl =
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
  await page.goto(atlasUrl);
  await expect(page).toHaveTitle(
    "Beteiligungsgalaxie — Öffentliche Finanzinstitute und ihre Verbindungen",
  );
  await settled(page);
  // Only the hubs carry names, all of them as stars.
  const named = graph.locator(".planet");
  const hubs = await named.evaluateAll((all) =>
    all.map((el) => el.getAttribute("aria-label")!),
  );
  expect(hubs.length).toBeGreaterThan(4);
  // The number of names depends on the usable area, not on a fixed dataset.
  const viewport = () =>
    graph.evaluate((el) => ({
      width: el.clientWidth,
      height: el.clientHeight,
    }));
  const mapSize = ({ width, height }: { width: number; height: number }) => {
    const scale = Math.min(
      2,
      Math.max(1, Math.min(width / 1500, height / 800)),
    );
    return { width: width / scale, height: height / scale, scale };
  };
  const screen = await viewport();
  const opening = mapSize(screen);
  const { width, height, scale } = opening;
  expect(hubs.length).toBeLessThanOrEqual(Math.round((width * height) / 17000));
  await expect(graph.locator(".planet.point")).toHaveCount(hubs.length);
  // Count distinct neighbours directly from the researched relationships,
  // not from the map's own ranking or the names that happen to be displayed.
  const degree = new Map(
    atlas.graph.institutions.map(({ id }) => [id, new Set<string>()]),
  );
  for (const { source, target } of atlas.graph.relationships) {
    degree.get(source)!.add(target);
    degree.get(target)!.add(source);
  }
  const leaders = [...degree].sort(
    ([a, linksA], [b, linksB]) => linksB.size - linksA.size || (a < b ? -1 : 1),
  );
  const ranks = leaders
    .slice(0, phone(page) ? 3 : 4)
    .map(([id, links]) => ({ id, degree: links.size }));
  const raw = ranks.filter((r) => !hubs.includes(atlas.profile(r.id).short));
  const qualified = new Map<string, { x: number; y: number }>();
  if (raw.length && !process.env.ATLAS_URL) {
    // Match the native public opening to an independent real Picture paint
    // of the same dimensions, with the actual browser font. No presumed
    // name budget or rank alone excuses an absent label.
    const bundle = await build({
      entryPoints: ["tests/all-nets.tsx", "src/style.css"],
      bundle: true,
      write: false,
      outdir: "unused",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
    });
    const harness = await page.context().newPage();
    try {
      await harness.setContent("<!doctype html><div id=root></div>");
      for (const { path, text } of bundle.outputFiles)
        await (path.endsWith(".css")
          ? harness.addStyleTag({ content: text })
          : harness.addScriptTag({ content: text }));
      const traces = await harness.evaluate(
        async ({ width, height, ids, ranks }) => {
          const map = await window.openMap({ width, height });
          return ids.map((id) => map.hubOpeningTrace(id, ranks));
        },
        {
          width,
          height,
          ids: raw.map((r) => r.id),
          ranks: ranks.map((r) => r.id),
        },
      );
      const evidence = [];
      for (const trace of traces) {
        const { home, near } = trace;
        const pixel = await graph.evaluate(
          (el, p) => {
            const canvas = el.querySelectorAll("canvas")[1],
              ratio = canvas.width / canvas.getBoundingClientRect().width;
            return Array.from(
              canvas
                .getContext("2d")!
                .getImageData(
                  Math.round(p.x * ratio),
                  Math.round(p.y * ratio),
                  1,
                  1,
                ).data,
            );
          },
          { x: home.point.x * scale, y: home.point.y * scale },
        );
        const names = home.labels.map((l) => atlas.profile(l.id).short);
        const sameOpening = JSON.stringify(names) === JSON.stringify(hubs);
        const accepted = qualifiedSkyHub(
          home,
          ranks,
          near.passes,
          pixel,
          sameOpening,
        );
        evidence.push({ trace, pixel, sameOpening, accepted });
        if (accepted)
          qualified.set(home.id, {
            x: home.point.x * scale,
            y: home.point.y * scale,
          });
      }
      await info.attach("ranked-open-sky-names-original-and-actual-proof", {
        body: JSON.stringify({ raw, oldFirst: hubs[0], ranks, evidence }),
        contentType: "application/json",
      });
    } finally {
      await harness.close();
    }
  }
  for (const { id } of raw) {
    if (process.env.ATLAS_URL) expect(hubs).toContain(atlas.profile(id).short);
    expect(
      qualified.has(id),
      "Absent top-ranked hub name lacks actual room/near evidence: " + id,
    ).toBe(true);
  }
  const openingStars = ({ width, height, scale }: typeof opening) => {
    const map = sky(atlas.graph, width > height ? 1.8 : 0.75, seatDirection);
    const { left, right, top, bottom } = map.box;
    const fit = Math.min(
      (width - 28) / (right - left),
      (height - 28) / (bottom - top),
    );
    return [...separate(map.positions)].map(([id, p]) => ({
      id,
      degree: degree.get(id)!.size,
      x: ((p.x - (left + right) / 2) * fit + width / 2) * scale,
      y: ((p.y - (top + bottom) / 2) * fit + height / 2) * scale,
    }));
  };
  const all = openingStars(opening);
  for (const [id, p] of qualified)
    expect(
      gap(
        p,
        all.find((s) => s.id === id)!,
      ),
      "Actual opening and projected position disagree: " + id,
    ).toBeLessThan(1);
  const largest = all.find((s) => s.id === leaders[0][0])!;
  // The actual largest star remains the visual comparison anchor even
  // where all eight name slots are occupied. Preserve the old first-name
  // assertion whenever the largest has its name.
  if (!qualified.has(largest.id))
    expect(hubs[0]).toBe(atlas.profile(largest.id).short);
  const paintedCenter = (star: Locator) =>
    star.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const canvas = el
        .closest(".viewport")!
        .querySelectorAll("canvas")[1]
        .getBoundingClientRect();
      return {
        x: box.x + box.width / 2 - canvas.x,
        y: box.y + box.height / 2 - canvas.y,
      };
    });
  const center =
    qualified.get(largest.id) ?? (await paintedCenter(named.first()));
  expect(gap(center, largest)).toBeLessThan(1);
  const apart = (stars: typeof all, star: typeof largest) =>
    Math.min(...stars.filter((s) => s.id !== star.id).map((s) => gap(s, star)));
  // Give the full portrait sky room to isolate both stars for the pixel
  // comparison after checking names, positions and near evidence above.
  const widePortrait = phone(page) || apart(all, largest) <= 28;
  if (widePortrait) {
    await page.setViewportSize({ width: 1120, height: 1480 });
    await page.goto(atlasUrl);
    await settled(page);
  }
  const comparisonScreen = widePortrait ? await viewport() : screen;
  const stars = widePortrait ? openingStars(mapSize(comparisonScreen)) : all;
  const brightStar = stars.find((s) => s.id === largest.id)!;
  const brightApart = apart(stars, brightStar);
  expect(brightApart, "The highest-ranked star is isolated").toBeGreaterThan(
    28,
  );
  let brightCenter = center;
  if (widePortrait) {
    brightCenter = brightStar;
    const brightName = graph.locator(".planet.point").and(
      graph.getByRole("button", {
        name: atlas.profile(brightStar.id).short,
        exact: true,
      }),
    );
    if (await brightName.count()) {
      brightCenter = await paintedCenter(brightName);
      expect(gap(brightCenter, brightStar)).toBeLessThan(1);
    }
  }
  expect(
    Math.min(brightCenter.x, comparisonScreen.width - brightCenter.x),
  ).toBeGreaterThan(14);
  expect(
    Math.min(brightCenter.y, comparisonScreen.height - brightCenter.y),
  ).toBeGreaterThan(22);
  // Pick lower-ranked stars independently of which names fit.
  const comparison = isolatedSkyComparison(
    stars
      .filter((s) => s.degree > 1 && s.degree * 2 <= largest.degree)
      .map((s) => ({ ...s, apart: apart(stars, s) })),
    largest.degree,
    comparisonScreen.width,
    comparisonScreen.height,
    !process.env.ATLAS_URL,
  );
  const lone = comparison.chosen;
  if (!comparison.old)
    await info.attach("original-isolated-six-degree-candidate-absent", {
      body: JSON.stringify({ old: null, chosen: lone ?? null }),
      contentType: "application/json",
    });
  expect(lone, "A lower-ranked, isolated star in the picture").toBeDefined();
  if (!lone) throw Error("No isolated comparison star");
  expect(lone.degree).toBeLessThan(largest.degree);
  expect(apart(stars, lone)).toBeGreaterThan(28);
  const contrast = comparison.contrast;
  expect(
    contrast,
    "A degree-selected star with comparable nominal area contrast",
  ).toBeDefined();
  if (!contrast) throw Error("No comparable isolated contrast star");
  expect(contrast.degree).toBeLessThan(largest.degree);
  expect(apart(stars, contrast)).toBeGreaterThan(28);
  const light = (at: { x: number; y: number }) =>
    graph.evaluate((net, at) => {
      const canvas = net.querySelectorAll("canvas")[1];
      const box = canvas.getBoundingClientRect();
      const ratio = canvas.width / box.width;
      const size = Math.round(24 * ratio);
      const { data } = canvas
        .getContext("2d")!
        .getImageData(
          at.x * ratio - size / 2,
          at.y * ratio - size / 2,
          size,
          size,
        );
      return {
        integrated: data.reduce((sum, v, i) => sum + (i % 4 === 3 ? v : 0), 0),
        center: canvas
          .getContext("2d")!
          .getImageData(
            Math.round(at.x * ratio),
            Math.round(at.y * ratio),
            1,
            1,
          ).data[3],
      };
    }, at);
  const faint = await light(lone);
  const bright = await light(brightCenter);
  const comparable = contrast === lone ? faint : await light(contrast);
  for (const mark of [bright, faint, comparable]) {
    expect(mark.center, "Actual painted star at its center").toBeGreaterThan(0);
    expect(mark.integrated).toBeGreaterThan(0);
  }
  await info.attach("actual-isolated-star-brightness", {
    body: JSON.stringify({
      screen: comparisonScreen,
      largest: { ...brightStar, apart: brightApart },
      brightCenter,
      lower: lone,
      contrast,
      bright,
      faint,
      comparable,
      originalRatio: bright.integrated / faint.integrated,
      requiredRatio: 1.4,
    }),
    contentType: "application/json",
  });
  // Never weaken the original comparison when it is a suitable fixture.
  // For a large capped comparison star, the hub must still really shine
  // brighter, while the independent comparable star keeps the 1.4 test.
  expect(bright.integrated).toBeGreaterThan(faint.integrated);
  expect(bright.integrated).toBeGreaterThan(1.4 * comparable.integrated);
});
test("Die Karte zeigt die Navigation und einen Zugang zur Hilfe", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await expect(
    page.getByRole("button", {
      name: /Kapitalstruktur|Zusammengefasst|Einzeln|Quellen|Netzwerk/,
    }),
  ).toHaveCount(0);
  await expect(page.getByText(/Weisungsrechte/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Datenstand/ })).toHaveCount(0);
  const panel = page.getByRole("dialog");
  await page.getByRole("button", { name: "Hilfe" }).click();
  await expect(panel).not.toContainText(/NORD|HanBG|Zusammengefasst/);
});

test("Datenblatt und Karte folgen derselben Auswahl", async ({ page }) => {
  await renderHistoricalAtlas(page);
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const panel = page.getByRole("dialog");
  await page.getByRole("searchbox").fill("HanBG");
  await page.getByRole("searchbox").press("Enter");
  await expect(preview).toContainText("1 erfasste Verbindung");
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Kapitalstruktur noch nicht erfasst");
  await panel.getByRole("button", { name: "NORD/LB", exact: true }).click();
  await expect(preview).toContainText("NORD/LB");
  await panel
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await panel
    .getByRole("region", { name: "Eigentümer" })
    .getByRole("button", { name: "Land Niedersachsen", exact: true })
    .click();
  await expect(
    panel.getByRole("heading", { name: "Land Niedersachsen", exact: true }),
  ).toBeVisible();
  await preview.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(
    panel.getByRole("heading", { name: "NORD/LB", exact: true }),
  ).toBeVisible();
  await panel.getByText("Mehr", { exact: true }).click();
  await panel.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await expect(preview).toContainText("8 erfasste Verbindungen");
  await preview.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(preview).toContainText("HanBG");
});

test("Zurück erhält die ausgewählte Fundstelle und den gezoomten Kartenausschnitt", async ({
  page,
}) => {
  await renderHistoricalAtlas(page);
  const search = page.getByRole("searchbox");
  await search.fill("NORD/LB");
  await search.press("Enter");
  await zoom(page, "in");
  const panel = page.getByRole("dialog");
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const neighbor = graph.getByRole("button", { name: "HanBG", exact: true });
  await neighbor.hover();
  // Within the net: on a low screen, tapping "Zurück" scrolls the page.
  const position = async () =>
    Math.round(
      (await neighbor.boundingBox())!.y - (await graph.boundingBox())!.y,
    );
  const before = await position();
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await panel.getByText(/^Nachweise \d+ Quellen/).click();
  const proof = panel
    .getByRole("region", { name: "Niedersachsen gesamt · Aufgliederung" })
    .getByRole("button", { name: /Anm\. 1 · Rundung/ })
    .first();
  await proof.click();
  await expect(panel.getByRole("link").first()).toBeVisible();
  await panel.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(proof).toBeFocused();
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect.poll(position).toBe(before);
});

test("HanBG zeigt das Stammkapital des Landes Niedersachsen im aktuellen Profil", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  await search.fill("HanBG");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const panel = page.getByRole("dialog");
  const owners = panel.getByRole("region", { name: "Eigentümer" });
  await expect(panel).toContainText("48,99 %");
  await panel
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  const share = owners.getByRole("button", {
    name: "Beziehung zu Land Niedersachsen",
  });
  await expect(share).toContainText("315.978.000,00 €");
  await expect(share).toContainText("100,00 %");
  await share.click();
  const detail = page.getByRole("dialog", { name: "Detailansicht" });
  await detail.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(detail).toContainText(
    "315.978.000,00 € von 315.978.000,00 € Stammkapital",
  );
  await detail
    .getByText("Nachweise zur Kapitalbeteiligung", { exact: true })
    .click();
  await expect(
    detail
      .getByRole("link", { name: /Geschäftsbericht 2025 der HanBG/ })
      .first(),
  ).toHaveAttribute(
    "href",
    "https://www.mf.niedersachsen.de/download/89481/Geschaeftsbericht_2025_nicht_barrierefrei_wird_nachgeliefert_.pdf",
  );
});
