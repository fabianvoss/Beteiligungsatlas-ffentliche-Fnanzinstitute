import { build } from "esbuild";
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

test.beforeEach(async ({ page }, info) => {
  if (info.title.startsWith("Ganz nah")) {
    page.on("console", (msg) => {
      if (msg.text().startsWith("ATLAS_CLOSEUP_LIMIT "))
        console.log(msg.text());
    });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  if (info.title.startsWith("Ganz nah")) {
    await page.evaluate(() =>
      Reflect.set(window, "__atlasDiagnosticClosest", true),
    );
  }
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
});

/** The room the map has in the browser on the owner's phone and laptop. */
const screen = (page: Page) =>
  phone(page) ? { width: 393, height: 566 } : { width: 1264, height: 418 };

/**
 * Deals out every so many-th institution to tests of about so many each. With
 * more institutions there are more tests, and none of them takes much longer.
 */
function split(
  every: number,
  each: number,
  length = atlas.graph.institutions.length,
): Part[] {
  const parts = Math.ceil(length / every / each);
  return Array.from({ length: parts }, (_, part) => ({ every, parts, part }));
}

const idsOf = ({ every, parts, part }: Part) =>
  atlas.graph.institutions
    .filter((_, i) => i % (every * parts) === every * part)
    .map((n) => n.id);
const surveyed = waySurvey(atlas);
const canSwitch = (id: string) => surveyed(id).canSwitch;
const waysOf = (id: string, view: "assets" | "influence") => surveyed(id)[view];
const views = [
  ["Unmittelbar", "direct", 40],
  ["Einfluss", "influence", 80],
  ["Vermögen", "assets", 80],
] as const;
for (const [name, view, each] of views)
  for (const part of split(1, each))
    test(`Jede Auswahl ist lesbar und zu bedienen: ${name}, Teil ${part.part + 1}`, async ({
      page,
    }) => {
      const flaws = await page.evaluate(
        async ([size, view, part]) => {
          const map = await window.openMap(size);
          return map.nets(map.some(part), view);
        },
        [screen(page), view, part] as const,
      );
      expect(flaws).toEqual([]);
    });

/** The room for a way on the same screens, where a long name takes two lines. */
const wayScreen = (page: Page) =>
  phone(page) ? { width: 393, height: 538 } : screen(page);
/** So much of it the result covers, and with a sentence above it. */
const result = (page: Page) =>
  phone(page) ? { foot: 103, sentence: 34 } : { foot: 79, sentence: 19 };
for (const [name, view, each] of [
  ["Einfluss", "influence", 40],
  ["Vermögen", "assets", 25],
] as const)
  for (const part of split(1, each))
    test(`Jeder Weg steht vollständig und lesbar in der Karte: ${name}, Teil ${part.part + 1}`, async ({
      page,
    }) => {
      const { count, found } = await page.evaluate(
        async ([size, view, part, result]) => {
          const map = await window.openMap(size);
          return map.ways(map.some(part), view, result);
        },
        [wayScreen(page), view, part, result(page)] as const,
      );
      const expected = idsOf(part).reduce(
        (sum, id) => sum + waysOf(id, view),
        0,
      );
      expect(count).toBe(expected);
      expect(found).toEqual([]);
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

const chapters = [
  ...views.map(([name, view]) => [name, view, false] as const),
  ["Vermögen, mit Bewegung", "assets", true] as const,
].flatMap((chapter) =>
  split(6, chapter[1] === "direct" ? 12 : 24).map(
    (part) => [...chapter, part] as const,
  ),
);
for (const [name, view, motion, part] of chapters)
  test(`Zurück zeigt genau das Bild von vorher: ${name}, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    if (motion) await page.emulateMedia({ reducedMotion: "no-preference" });
    const { count, found } = await page.evaluate(
      async ([size, view, foot, part]) => {
        const map = await window.openMap(size);
        return map.returned(map.some(part), view, foot);
      },
      [wayScreen(page), view, result(page).foot, part] as const,
    );
    expect(count).toBe(
      idsOf(part).filter((id) => view === "direct" || waysOf(id, view) > 0)
        .length,
    );
    expect(found).toEqual([]);
  });

for (const part of split(60, 5))
  test(`Ins ganze Netz zurück zeigt den Himmel vom Öffnen, ob der Rechner schnell zeichnet oder langsam, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const found = await page.evaluate(
      async ([size, part]) => {
        const map = await window.openMap(size);
        return map.left(map.some(part), [16, 90, 400]);
      },
      [screen(page), part] as const,
    );
    expect(found).toEqual([]);
  });

// Keep every formerly sampled eligible way, and add further eligible ones.
// A fixed sample of institution IDs becomes increasingly sparse in *ways*
// as municipalities and other nodes without calculated paths are researched.
// This expands coverage instead of lowering the per-test minimum of executed
// interactions. The geometric hitability problem remains #194.
const eligibleWays = atlas.graph.institutions
  .map(({ id }, index) => ({ id, index }))
  .filter(({ id }) => waysOf(id, "assets") > 0);
const regainedParts = sampleWayIds(eligibleWays, 6, 3, 24);
const draggedParts = sampleWayIds(eligibleWays, 12, 6, 16);

for (const [step, part] of [1.05, 1.5].flatMap((step) =>
  regainedParts.map((part) => [step, part] as const),
))
  test(`Wo immer die ausgewählte Institution zu treffen ist, holt Heranzoomen den Weg zurück, in Schritten von ${step}, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    const { count, lost } = await page.evaluate(
      async ([size, step, foot, ids]) => {
        const map = await window.openMap(size);
        return map.regained(ids, "assets", foot, step);
      },
      [wayScreen(page), step, result(page).foot, part.ids] as const,
    );
    expect(count).toBeGreaterThan(8);
    expect(lost).toEqual([]);
  });

for (const part of draggedParts)
  test(`Nach dem Verschieben zählt beim Heranzoomen, was dann in der Mitte liegt, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    const { count, wrong } = await page.evaluate(
      async ([size, ids]) => {
        const map = await window.openMap(size);
        return map.dragged(ids, "assets");
      },
      [screen(page), part.ids] as const,
    );
    expect(wrong).toEqual([]);
    expect(count.back).toBeGreaterThan(5);
    expect(count.away).toBeGreaterThan(5);
  });

for (const part of split(12, 36))
  test(`In einer anderen Ansicht zurück stehen die Namen wie dort üblich, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    const { count, found } = await page.evaluate(
      async ([size, part]) => {
        const map = await window.openMap(size);
        return map.switched(map.some(part));
      },
      [screen(page), part] as const,
    );
    expect(count).toBe(idsOf(part).filter(canSwitch).length);
    expect(found).toEqual([]);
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
    console.log(
      "ATLAS_ACTUAL_CLOSEST " +
        JSON.stringify({
          project: test.info().project.name,
          count: count ?? atlas.graph.institutions.length,
          zoom,
          allowed: closeUpZoomLimit(count ?? atlas.graph.institutions.length),
          flaws: found,
        }),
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

for (const part of split(40, 12))
  test(`Beim Heranzoomen wird kein Zeichen wieder zum Stern, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    const found = await page.evaluate(
      async ([size, part]) => {
        const map = await window.openMap(size);
        return map.shrunk(map.some(part));
      },
      [screen(page), part] as const,
    );
    expect(found).toEqual([]);
  });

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

for (const part of split(9, 24))
  test(`Nach dem Aufheben der Auswahl steht die Institution weiter mit Namen da, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    const found = await page.evaluate(
      async ([size, part]) => {
        const map = await window.openMap(size);
        return map.nameless(map.some(part));
      },
      [screen(page), part] as const,
    );
    expect(found).toEqual([]);
  });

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

test("Ganz nah hat jede Institution Zeichen und Namen, Diagnose größter Bestand", async ({
  page,
}) => {
  test.slow();
  const count = stressCount(atlas.graph.institutions.length, 2000);
  const { found, zoom } = await page.evaluate(
    async (size) => (await window.openMap(size)).closest(),
    { ...screen(page), count },
  );
  console.log(
    "ATLAS_ACTUAL_CLOSEST " +
      JSON.stringify({
        project: test.info().project.name,
        count,
        zoom,
        allowed: closeUpZoomLimit(count),
        flaws: found,
      }),
  );
  expect(found).toEqual([]);
  expect(zoom).toBeLessThan(closeUpZoomLimit(count));
});

// Temporary exact-stock browser validation, never merge.
for (const [view, ids] of [
  ["influence", ["vc-mittelrhein"]],
  [
    "assets",
    [
      "deutsche-rueck",
      "sv-gebaeude",
      "sv-leben",
      "sv-sachsen-leben",
      "sv-pojistovna",
      "mbg-sachsen",
      "sparkasse-hochfranken",
      "zv-sparkasse-hochfranken",
      "zv-sparkasse-mittelfranken-sued",
      "sparkasse-freiburg-noerdlicher-breisgau",
    ],
  ],
  [
    "assets",
    [
      "sparkasse-heidelberg",
      "sparkasse-hochrhein",
      "sparkasse-kraichgau",
      "sparkasse-neckartal-odenwald",
      "sparkasse-offenburg-ortenau",
      "sparkasse-schwarzwald-baar",
      "bav-beteiligung-oeffentliche-versicherer",
      "s-markt-mehrwert",
      "s-markt-mehrwert-geschaeftsfuehrung",
      "deutsche-assistance-service",
    ],
  ],
] as const) {
  test(`Fullstock Diagnose Auswahl ${view} ${ids[0]}`, async ({ page }) => {
    const results = await page.evaluate(
      async ([size, view, ids]) => {
        const map = await window.openMap(size);
        return ids.map((id) => ({ id, flaws: map.nets([id], view) }));
      },
      [screen(page), view, [...ids]] as const,
    );
    console.log("ATLAS_ACTUAL_NETS " + JSON.stringify(results));
    expect(results.flatMap((result) => result.flaws)).toEqual([]);
  });
}
