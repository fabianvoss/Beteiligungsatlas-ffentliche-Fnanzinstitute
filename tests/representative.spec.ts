import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { atlas } from "../src/model.ts";

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import type { RepresentativeManifest } from "./representative-manifest.ts";
import { phone, choose, show, settled, zoom } from "./controls.ts";
import { closeUpZoomLimit, stressCount } from "./graphs.ts";
import { waySurvey } from "./stock.ts";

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

/** The room for a way on the same screens, where a long name takes two lines. */
const wayScreen = (page: Page) =>
  phone(page) ? { width: 393, height: 538 } : screen(page);
/** So much of it the result covers, and with a sentence above it. */
const result = (page: Page) =>
  phone(page) ? { foot: 103, sentence: 34 } : { foot: 79, sentence: 19 };

const path = process.env.ATLAS_REPRESENTATIVE_MANIFEST;
if (!path)
  throw Error("Representative manifest not prepared by playwright.config");
const contents = readFileSync(path, "utf8");
const manifestSeal = createHash("sha256").update(contents).digest("hex");
if (manifestSeal !== process.env.ATLAS_REPRESENTATIVE_MANIFEST_SHA256)
  throw Error(
    "Representative manifest changed after deterministic verification",
  );
const manifest = JSON.parse(contents) as RepresentativeManifest;
if (manifest.digest !== graphDigest)
  throw Error(
    "Representative graph digest differs: " +
      manifest.digest +
      " != " +
      graphDigest,
  );
const survey = waySurvey(atlas);
const chunk = <T>(all: readonly T[], each: number) =>
  Array.from({ length: Math.ceil(all.length / each) }, (_, i) =>
    all.slice(i * each, (i + 1) * each),
  );
function split(
  every: number,
  each: number,
  length = atlas.graph.institutions.length,
) {
  const parts = Math.ceil(length / every / each);
  return Array.from({ length: parts }, (_, part) => ({ every, parts, part }));
}
for (const r of manifest.routes) {
  test(`Weg: ${r.view}/${r.focus}/${r.source}/${r.target}`, async ({
    page,
  }, info) => {
    info.annotations.push({ type: "risk", description: r.reasons.join("; ") });
    const resultFound = await page.evaluate(
      async ({ r, size, result }) => {
        const map = await window.openMap(size);
        return map.ways([r.focus], r.view, result, {
          source: r.source,
          target: r.target,
          expectedSteps: r.steps,
        });
      },
      { r, size: { ...wayScreen(page), graphDigest }, result: result(page) },
    );
    expect(resultFound.count).toBe(1);
    expect(resultFound.found).toEqual([]);
  });
}
// Two explicitly observed desktop physical regressions are mandatory in
// addition to the ordinary all-device route cases. The older semantic
// assertions did not expose the foreign station chord / omitted opening
// quantities. Reuse the exact measured physical proof, without an exception.
for (const r of manifest.routes.filter(
  (route) =>
    route.view === "assets" &&
    route.source === route.focus &&
    route.target === "oev-online-dienste" &&
    ["sparkasse-vorderpfalz", "zv-sparkasse-vorderpfalz"].includes(route.focus),
)) {
  test(`Physischer Weg: ${r.focus}/${r.target}`, async ({ page }, info) => {
    test.skip(
      info.project.name !== "Desktop",
      "Exact measured desktop chord/figure regression; ordinary route remains required on this device",
    );
    info.annotations.push({
      type: "risk",
      description:
        "Actual native foreign station chord and omitted opening quantities; no waiver",
    });
    const proof = await page.evaluate(
      async ({ r, size }) => {
        const map = await window.openMap(size);
        return map.denseWayPhysicalRegression(r.focus, r.target, r.steps);
      },
      { r, size: screen(page) },
    );
    await info.attach("physical-way", {
      body: JSON.stringify(proof),
      contentType: "application/json",
    });
    expect.soft(proof.memberCount).toBe(r.members.length);
    expect
      .soft(proof.ordered)
      .toEqual(r.steps.map(({ from, to }) => "step " + from + " " + to));
    expect
      .soft(proof.nearNames)
      .toEqual([...new Set(r.steps.flatMap(({ from, to }) => [from, to]))]);
    expect.soft(proof.nearFigures).toEqual(proof.ordered);
    expect.soft(proof.stable).toBe(true);
    if (proof.quoteDeferralAccepted) {
      expect.soft(r.focus).toBe("sparkasse-vorderpfalz");
      const expected = [
        ["step provinzial-rheinland-holding provinzial-holding", "44,50 %"],
        ["step sv-holding-stuttgart sv-leben", "99,99 %"],
        ["step bsoe sv-holding-dresden", "49,00 %"],
        ["step provinzial-holding provinzial-next", "100,00 %"],
        ["step bayern-versicherung-leben bsoe", "45,00 %"],
      ];
      expect
        .soft(proof.deferredQuotes.map(({ id, value }) => [id, value]))
        .toEqual(expected);
      expect
        .soft(proof.opening.errors)
        .toEqual(expected.map(([id]) => "exact figure:" + id));
      for (const quote of proof.deferredQuotes) {
        expect.soft(quote.width).toBeGreaterThan(0);
        expect
          .soft(quote.slots.map(({ t }) => t))
          .toEqual([0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7]);
        expect.soft(quote.freeSlots).toEqual([]);
        expect.soft(quote.slots.every((s) => s.blockers.length > 0)).toBe(true);
        expect.soft(quote.near.id).toBe(quote.id);
        expect.soft(quote.near.value).toBe(quote.value);
        expect.soft(quote.near.hits).toEqual(Array(4).fill("line:" + quote.id));
      }
    } else {
      expect.soft(proof.deferredQuotes).toEqual([]);
      expect.soft(proof.unresolvedOpeningErrors).toEqual(proof.opening.errors);
      expect.soft(proof.opening.errors).toEqual([]);
    }
    expect.soft(proof.unresolvedOpeningErrors).toEqual([]);
  });
}
for (const n of manifest.nets) {
  test(`Netz: ${n.view}/${n.focus}`, async ({ page }, info) => {
    info.annotations.push({ type: "risk", description: n.reasons.join("; ") });
    const found = await page.evaluate(
      async ({ size, n }) =>
        (await window.openMap(size)).nets([n.focus], n.view, {
          lineIds: n.lineIds,
          memberIds: n.memberIds,
        }),
      { size: screen(page), n },
    );
    expect(found).toEqual([]);
  });
}
for (const view of ["direct", "influence", "assets"] as const) {
  const ids = [
    ...new Set(
      manifest.nets
        .filter(
          (n) =>
            n.view === view && (view === "direct" || survey(n.focus)[view] > 0),
        )
        .map((n) => n.focus),
    ),
  ];
  for (const motion of view === "assets" ? [false, true] : [false]) {
    for (const [i, part] of chunk(ids, 3).entries()) {
      test(`Zurück: ${view}, Bewegung ${motion}, ${i + 1}: ${part.join(",")}`, async ({
        page,
      }) => {
        if (motion) await page.emulateMedia({ reducedMotion: "no-preference" });
        const got = await page.evaluate(
          async ({ size, view, foot, part }) =>
            (await window.openMap(size)).returned(part, view, foot),
          {
            size: { ...wayScreen(page), graphDigest },
            view,
            foot: result(page).foot,
            part,
          },
        );
        expect(got.count).toBe(part.length);
        expect(got.found).toEqual([]);
      });
    }
  }
}
test("Ins ganze Netz zurück zeigt den Himmel vom Öffnen bei drei Tempi", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const found = await page.evaluate(
    async ({ size, ids }) =>
      (await window.openMap(size)).left(ids, [16, 90, 400]),
    { size: screen(page), ids: manifest.skyIds.slice(0, 6) },
  );
  expect(found).toEqual([]);
});
for (const step of [1.05, 1.5]) {
  test(`Wiederöffnung echter Treffer bei Schritt ${step}`, async ({ page }) => {
    const got = await page.evaluate(
      async ({ size, step, foot, ids }) =>
        (await window.openMap(size)).regained(ids, "assets", foot, step),
      {
        size: { ...wayScreen(page), graphDigest },
        step,
        foot: result(page).foot,
        ids: manifest.gestureIds,
      },
    );
    expect(got.count).toBeGreaterThan(8);
    expect(got.lost).toEqual([]);
  });
}
test("Nach dem Verschieben zählt beim Heranzoomen die Mitte", async ({
  page,
}) => {
  const got = await page.evaluate(
    async ({ size, ids }) =>
      (await window.openMap(size)).dragged(ids, "assets"),
    { size: screen(page), ids: manifest.gestureIds },
  );
  expect(got.wrong).toEqual([]);
  expect(got.count.back).toBeGreaterThan(5);
  expect(got.count.away).toBeGreaterThan(5);
});
for (const [i, ids] of chunk(manifest.gestureIds, 4).entries()) {
  test(`Ansichtswechsel und Zurück ${i + 1}: ${ids.join(",")}`, async ({
    page,
  }) => {
    const got = await page.evaluate(
      async ({ size, ids }) => (await window.openMap(size)).switched(ids),
      { size: screen(page), ids },
    );
    expect(got.count).toBe(ids.filter((id) => survey(id).canSwitch).length);
    expect(got.found).toEqual([]);
  });
}
for (const [i, ids] of chunk(manifest.skyIds, 2).entries()) {
  test(`Beim Heranzoomen kein Symbol zum Stern ${i + 1}: ${ids.join(",")}`, async ({
    page,
  }) => {
    const found = await page.evaluate(
      async ({ size, ids }) => (await window.openMap(size)).shrunk(ids),
      { size: screen(page), ids },
    );
    expect(found).toEqual([]);
  });
  test(`Nach dem Aufheben weiterhin Namen ${i + 1}: ${ids.join(",")}`, async ({
    page,
  }) => {
    const found = await page.evaluate(
      async ({ size, ids }) => (await window.openMap(size)).nameless(ids),
      { size: screen(page), ids },
    );
    expect(found).toEqual([]);
  });
}
test("VBG: tatsächlich gedrehte Geräteansicht, Rückkehr und Ansichtswechsel", async ({
  page,
}, info) => {
  const native =
    info.project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 };
  const rotated = { width: native.height, height: native.width };
  await page.setViewportSize(native);
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await choose(page, "VBG");
  await show(page, "Vermögen");
  const focus = page
    .getByRole("region", { name: "Beteiligungsnetz" })
    .getByRole("button", { name: "VBG", exact: true });
  const verify = async () => {
    await settled(page);
    await expect(focus).toHaveAttribute("aria-pressed", "true");
    await expect(focus).toBeInViewport({ ratio: 1 });
  };
  await verify();
  await page.setViewportSize(rotated);
  await verify();
  await zoom(page, "in");
  await verify();
  await zoom(page, "out");
  await verify();
  await page.setViewportSize(native);
  await verify();
  await show(page, "Unmittelbar");
  await verify();
  await show(page, "Einfluss");
  await verify();
  await show(page, "Vermögen");
  await verify();
});
test("Ganz herausgezoomt löst sich ein Weg auf, und nur an der ausgewählten Institution holt Heranzoomen ihn zurück", async ({
  page,
}) => {
  let others = 0;
  for (const [from, to] of [
    ["Sparkasse Saarbrücken", "BBS Saarland"],
    ["Land Niedersachsen", "NORD/LB"],
  ] as const)
    for (const step of [1.05, 1.5]) {
      const { wrong, apart } = await page.evaluate(
        async ([size, from, to, foot, step]) => {
          const map = await window.openMap(size);
          return map.dissolved(from, to, "assets", foot, step);
        },
        [wayScreen(page), from, to, result(page).foot, step] as const,
      );
      expect(wrong, `${from} → ${to}, ${step}`).toEqual([]);
      others += apart - 1;
    }
  expect(others).toBeGreaterThan(4);
});

test("Dicht neben der Auswahl heraus und wieder heran: Was unter dem Finger liegt, bleibt dort", async ({
  page,
}) => {
  const { count, slipped } = await page.evaluate(
    async (size) => (await window.openMap(size)).slipped("Brandkasse Hannover"),
    screen(page),
  );
  expect(slipped).toEqual([]);
  expect(count).toBeGreaterThan(1);
});

for (const count of [
  undefined,
  stressCount(atlas.graph.institutions.length, 1500),
]) {
  const many = count ? `, auch wenn es ${count} sind` : "";
  test(`Ganz nah hat jede Institution Zeichen und Namen${many}`, async ({
    page,
  }) => {
    test.slow(!!count, "Doppelt so viele Bildschirme");
    const { found, zoom } = await page.evaluate(
      async (size) => (await window.openMap(size)).closest(),
      { ...screen(page), count },
    );
    expect(found).toEqual([]);
    expect(zoom).toBeLessThan(
      closeUpZoomLimit(count ?? atlas.graph.institutions.length),
    );
  });

  for (const [index, at] of [
    { x: 0.5, y: 0.5 },
    { x: 0.3, y: 0.7 },
    { x: 0.62, y: 0.35 },
    // Nothing stands here.
    { x: 0.02, y: 0.03 },
  ].entries())
    test(`Beim Zoomen behält der Himmel seine Form, und was unter dem Finger liegt, bleibt dort${many}, Punkt ${index + 1}`, async ({
      page,
    }) => {
      const { wrong, count: stars } = await page.evaluate(
        async ([size, at]) =>
          (await window.openMap(size)).shape(
            at,
            [1.1, 1.25, 1.4, 1.5, 1.5, 1.6, 2, 3, 0.5, 0.4, 0.5, 0.7],
          ),
        [{ ...screen(page), count }, at] as const,
      );
      expect(wrong).toEqual([]);
      expect(stars).toBe(count ?? atlas.graph.institutions.length);
    });
}

for (const count of [
  undefined,
  stressCount(atlas.graph.institutions.length, 2000),
])
  for (const { part, parts } of split(
    1,
    count ? Math.ceil(2000 / 3) : 1093,
    count ?? atlas.graph.institutions.length,
  )) {
    const stock = `, ${count ?? atlas.graph.institutions.length} Institutionen, Teil ${part + 1}`;
    test(`Aus jeder Nähe tragen fast alle Knotenpunkte im Bild ihren Namen${stock}`, async ({
      page,
    }) => {
      const { count: symbols, nameless } = await page.evaluate(
        async ([size, part, parts]) =>
          (await window.openMap(size)).hubs(part, parts),
        [{ ...screen(page), count }, part, parts] as const,
      );
      expect(symbols).toBeGreaterThan(150);
      expect(nameless.length / symbols, nameless.join(", ")).toBeLessThan(0.05);
    });
  }

test("Der Himmel zeigt beim Öffnen jede Institution, auch unter den Namen", async ({
  page,
}) => {
  const { stars, all } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return { stars: map.stars(), all: map.ids.length };
  }, screen(page));
  expect(all).toBe(atlas.graph.institutions.length);
  expect(stars).toBe(atlas.graph.institutions.length);
});

test("Auch eine blasse Linie im Umfeld lässt sich öffnen, wo sie allein liegt", async ({
  page,
}) => {
  const { lines, share } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.pale("NORD/LB");
  }, screen(page));
  expect(lines).toBeGreaterThan(5);
  // Most of the free space still opens nothing.
  expect(share).toBeLessThan(0.25);
});

test("Weitab von der letzten Auswahl fehlt keine ihrer Linien", async ({
  page,
}) => {
  const { drawn, other } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.trace("SGVSH", "DSGV e.V.");
  }, screen(page));
  expect(drawn).toBeGreaterThan(1000);
  expect(other).toBe(0);
});
