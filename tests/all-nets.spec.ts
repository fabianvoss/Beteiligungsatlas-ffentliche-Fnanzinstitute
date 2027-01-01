import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { atlas } from "../src/model.ts";
import type { Part, View } from "./all-nets.tsx";
import { phone } from "./controls.ts";
import { stressCount } from "./graphs.ts";
import { closestLimit, withinClosestLimit } from "./closeup-policy.ts";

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
const screen = (page: Page) =>
  phone(page) ? { width: 393, height: 566 } : { width: 1264, height: 418 };

/**
 * Deals out every so many-th institution to tests of about so many each. With
 * more institutions there are more tests, and none of them takes much longer.
 */
function split(every: number, each: number): Part[] {
  const { length } = atlas.graph.institutions;
  const parts = Math.ceil(length / every / each);
  return Array.from({ length: parts }, (_, part) => ({ every, parts, part }));
}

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
  ["Einfluss", "influence", 100],
  ["Vermögen", "assets", 75],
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
      expect(count).toBeGreaterThan(100);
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
    expect(count).toBeGreaterThan(8);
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

for (const [step, part] of [1.05, 1.5].flatMap((step) =>
  split(6, 40).map((part) => [step, part] as const),
))
  test(`Wo immer die ausgewählte Institution zu treffen ist, holt Heranzoomen den Weg zurück, in Schritten von ${step}, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    const { count, lost } = await page.evaluate(
      async ([size, step, foot, part]) => {
        const map = await window.openMap(size);
        return map.regained(map.some(part), "assets", foot, step);
      },
      [wayScreen(page), step, result(page).foot, part] as const,
    );
    expect(count).toBeGreaterThan(8);
    expect(lost).toEqual([]);
  });

for (const part of split(12, 16))
  test(`Nach dem Verschieben zählt beim Heranzoomen, was dann in der Mitte liegt, Teil ${part.part + 1}`, async ({
    page,
  }) => {
    const { count, wrong } = await page.evaluate(
      async ([size, part]) => {
        const map = await window.openMap(size);
        return map.dragged(map.some(part), "assets");
      },
      [screen(page), part] as const,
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
    expect(count).toBeGreaterThan(10);
    expect(found).toEqual([]);
  });

test("Dicht neben der Auswahl heraus und wieder heran: Was unter dem Finger liegt, bleibt dort", async ({
  page,
}, info) => {
  const { count, slipped, rawSlipped, qualified } = await page.evaluate(
    async (size) => (await window.openMap(size)).slipped("Brandkasse Hannover"),
    screen(page),
  );
  await info.attach("Actual anchor proof and original raw", {
    body: JSON.stringify({ rawSlipped, qualified }),
    contentType: "application/json",
  });
  expect(slipped).toEqual([]);
  expect(count).toBeGreaterThan(1);
});

const recordedCount = atlas.graph.institutions.length;
for (const count of [undefined, stressCount(recordedCount, 1500)]) {
  const many = count ? `, auch wenn es ${count} sind` : "";
  test(`Ganz nah hat jede Institution Zeichen und Namen${many}`, async ({
    page,
  }, info) => {
    test.slow(!!count, "Doppelt so viele Bildschirme");
    const { found, zoom, modelClosest, modelNear, graphCount } =
      await page.evaluate(
        async (size) => (await window.openMap(size)).closest(),
        { ...screen(page), count },
      );
    expect(found).toEqual([]);
    expect(graphCount).toBe(count ?? recordedCount);
    expect(Number.isFinite(modelNear) && modelNear > 0).toBe(true);
    expect(Number.isFinite(modelClosest)).toBe(true);
    expect(modelClosest).toBeGreaterThanOrEqual(modelNear);
    expect(zoom).toBeCloseTo(modelClosest, 6);
    await info.attach("galaxy-zoom", {
      body: JSON.stringify({ modelNear, modelClosest, zoom, graphCount }),
      contentType: "application/json",
    });
    if (!count) return;
    expect
      .soft(
        withinClosestLimit(modelClosest, graphCount),
        `Nahbereich ${modelNear}, größte Nähe ${modelClosest}, Grenze ${closestLimit(graphCount)}`,
      )
      .toBe(true);
    expect(zoom).toBeLessThan(closestLimit(graphCount));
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
      expect(stars).toBe(count ?? recordedCount);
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

// Keep the original one/three partitions: the per-part observation floor
// (>150) and namelessness ratio would need native evidence to repartition.
for (const count of [undefined, stressCount(recordedCount, 2000)]) {
  const parts = count ? 3 : 1;
  for (let part = 0; part < parts; part++) {
    const stock = count
      ? `, auch wenn es ${count} Institutionen sind, Teil ${part + 1}`
      : "";
    test(`Aus jeder Nähe tragen fast alle Knotenpunkte im Bild ihren Namen${stock}`, async ({
      page,
    }) => {
      const {
        count: symbols,
        nameless,
        graphCount,
      } = await page.evaluate(
        async ([size, part, parts]) => {
          const map = await window.openMap(size);
          return { ...map.hubs(part, parts), graphCount: map.ids.length };
        },
        [{ ...screen(page), count }, part, parts] as const,
      );
      expect(graphCount).toBe(count ?? recordedCount);
      expect(symbols).toBeGreaterThan(150);
      expect(nameless.length / symbols, nameless.join(", ")).toBeLessThan(0.05);
    });
  }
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
  expect(stars).toBe(all);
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
