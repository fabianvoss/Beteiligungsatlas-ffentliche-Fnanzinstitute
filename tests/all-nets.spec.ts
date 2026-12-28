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

/** So much the result below a way covers at most. */
const foot = 96;
for (const [name, view, parts] of [
  ["Einfluss", "influence", 4],
  ["Vermögen", "assets", 4],
] as const)
  for (let part = 0; part < parts; part++)
    test(`Jeder Weg steht vollständig und lesbar in der Karte: ${name}, Teil ${part + 1}`, async ({
      page,
    }) => {
      const { count, found } = await page.evaluate(
        async ([size, view, part, parts, foot]) => {
          const map = await window.openMap(size);
          return map.ways(
            map.ids.filter((_, i) => i % parts === part),
            view,
            foot,
          );
        },
        [screen(page), view, part, parts, foot] as const,
      );
      expect(count).toBeGreaterThan(300);
      expect(found).toEqual([]);
    });

for (const count of [undefined, 1300])
  test(`Ganz nah hat jede Institution Zeichen und Namen${count ? ", auch wenn es 1.300 sind" : ""}`, async ({
    page,
  }) => {
    test.slow(!!count, "Gut 3.000 Bildschirme");
    const flaws = await page.evaluate(
      async (size) => (await window.openMap(size)).sky(),
      { ...screen(page), count },
    );
    expect(flaws).toEqual([]);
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
