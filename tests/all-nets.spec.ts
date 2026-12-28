import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import type { View } from "./all-nets.tsx";
import { phone } from "./controls.ts";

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

const institutions = (page: Page) =>
  page.evaluate(
    async (size) => (await window.openMap(size)).ids.length,
    screen(page),
  );

const views: [string, View, number][] = [
  ["Unmittelbar", "direct", 4],
  ["Einfluss", "influence", 3],
  ["Vermögen", "assets", 3],
];
for (const [name, view, parts] of views)
  for (let part = 0; part < parts; part++)
    test(`Jede Auswahl ist lesbar und zu bedienen: ${name}, Teil ${part + 1}`, async ({
      page,
    }) => {
      const flaws = await page.evaluate(
        async ([size, view, part, parts]) => {
          const map = await window.openMap(size);
          return map.nets(
            map.ids.filter((_, i) => i % parts === part),
            view,
          );
        },
        [screen(page), view, part, parts] as const,
      );
      expect(flaws).toEqual([]);
    });

/** The room for a way on the same screens, where a long name takes two lines. */
const wayScreen = (page: Page) =>
  phone(page) ? { width: 393, height: 538 } : screen(page);
/** So much of it the result covers, and with a sentence above it. */
const result = (page: Page) =>
  phone(page) ? { foot: 103, sentence: 34 } : { foot: 79, sentence: 19 };
for (const [name, view, parts] of [
  ["Einfluss", "influence", 10],
  ["Vermögen", "assets", 10],
] as const)
  for (let part = 0; part < parts; part++)
    test(`Jeder Weg steht vollständig und lesbar in der Karte: ${name}, Teil ${part + 1}`, async ({
      page,
    }) => {
      const { count, found } = await page.evaluate(
        async ([size, view, part, parts, result]) => {
          const map = await window.openMap(size);
          return map.ways(
            map.ids.filter((_, i) => i % parts === part),
            view,
            result,
          );
        },
        [wayScreen(page), view, part, parts, result(page)] as const,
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
].flatMap((chapter) => [0, 1, 2].map((part) => [...chapter, part] as const));
for (const [name, view, motion, part] of chapters)
  test(`Zurück zeigt genau das Bild von vorher: ${name}, Teil ${part + 1}`, async ({
    page,
  }) => {
    if (motion) await page.emulateMedia({ reducedMotion: "no-preference" });
    const { count, found } = await page.evaluate(
      async ([size, view, foot, part]) => {
        const map = await window.openMap(size);
        return map.returned(
          map.ids.filter((_, i) => i % 18 === part * 6),
          view,
          foot,
        );
      },
      [wayScreen(page), view, result(page).foot, part] as const,
    );
    expect(count).toBeGreaterThan(8);
    expect(found).toEqual([]);
  });

test("Ins ganze Netz zurück zeigt den Himmel vom Öffnen, ob der Rechner schnell zeichnet oder langsam", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const found = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.left(
      map.ids.filter((_, i) => i % 60 === 0),
      [16, 90, 400],
    );
  }, screen(page));
  expect(found).toEqual([]);
});

for (const [step, part] of [1.05, 1.5].flatMap((step) =>
  [0, 1, 2, 3].map((part) => [step, part] as const),
))
  test(`Wo immer die ausgewählte Institution zu treffen ist, holt Heranzoomen den Weg zurück, in Schritten von ${step}, Teil ${part + 1}`, async ({
    page,
  }) => {
    const { count, lost } = await page.evaluate(
      async ([size, step, foot, part]) => {
        const map = await window.openMap(size);
        return map.regained(
          map.ids.filter((_, i) => i % 24 === part * 6),
          "assets",
          foot,
          step,
        );
      },
      [wayScreen(page), step, result(page).foot, part] as const,
    );
    expect(count).toBeGreaterThan(8);
    expect(lost).toEqual([]);
  });

test("Nach dem Verschieben zählt beim Heranzoomen, was dann in der Mitte liegt", async ({
  page,
}) => {
  const { count, wrong } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.dragged(
      map.ids.filter((_, i) => i % 12 === 0),
      "assets",
    );
  }, screen(page));
  expect(wrong).toEqual([]);
  expect(count.back).toBeGreaterThan(5);
  expect(count.away).toBeGreaterThan(5);
});

test("In einer anderen Ansicht zurück stehen die Namen wie dort üblich", async ({
  page,
}) => {
  const { count, found } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.switched(map.ids.filter((_, i) => i % 12 === 0));
  }, screen(page));
  expect(count).toBeGreaterThan(10);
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

for (const count of [undefined, 1500]) {
  const many = count ? ", auch wenn es 1.500 sind" : "";
  test(`Ganz nah hat jede Institution Zeichen und Namen${many}`, async ({
    page,
  }) => {
    test.slow(!!count, "Doppelt so viele Bildschirme");
    const { found, zoom } = await page.evaluate(
      async (size) => (await window.openMap(size)).closest(),
      { ...screen(page), count },
    );
    expect(found).toEqual([]);
    expect(zoom).toBeLessThan(count ? 80 : 40);
  });

  test(`Beim Zoomen behält der Himmel seine Form, und was unter dem Finger liegt, bleibt dort${many}`, async ({
    page,
  }) => {
    for (const at of [
      { x: 0.5, y: 0.5 },
      { x: 0.3, y: 0.7 },
      { x: 0.62, y: 0.35 },
      // Nothing stands here.
      { x: 0.02, y: 0.03 },
    ]) {
      const { wrong, count: stars } = await page.evaluate(
        async ([size, at]) =>
          (await window.openMap(size)).shape(
            at,
            [1.1, 1.25, 1.4, 1.5, 1.5, 1.6, 2, 3, 0.5, 0.4, 0.5, 0.7],
          ),
        [{ ...screen(page), count }, at] as const,
      );
      expect(wrong).toEqual([]);
      expect(stars).toBe(count ?? (await institutions(page)));
    }
  });
}

test("Beim Heranzoomen wird kein Zeichen wieder zum Stern", async ({
  page,
}) => {
  const found = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.shrunk(map.ids.filter((_, i) => i % 40 === 0));
  }, screen(page));
  expect(found).toEqual([]);
});

test("Aus jeder Nähe tragen fast alle Knotenpunkte im Bild ihren Namen", async ({
  page,
}) => {
  const { count, nameless } = await page.evaluate(
    async (size) => (await window.openMap(size)).hubs(),
    screen(page),
  );
  expect(count).toBeGreaterThan(150);
  expect(nameless.length / count, nameless.join(", ")).toBeLessThan(0.05);
});

test("Nach dem Aufheben der Auswahl steht die Institution weiter mit Namen da", async ({
  page,
}) => {
  const found = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.nameless(map.ids.filter((_, i) => i % 9 === 0));
  }, screen(page));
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
