import type { Page } from "@playwright/test";
import { build } from "esbuild";
import { dirname } from "node:path";
import { readFile } from "node:fs/promises";
import type { loadAtlas } from "../src/atlas.ts";

/** The whole application on a synthetic snapshot instead of the published data. */
export async function renderAtlas(
  page: Page,
  fixture?: object,
  options?: Parameters<typeof loadAtlas>[1],
  entry = "src/app.tsx",
) {
  if (options && !fixture)
    throw Error("Aktivierung nur für synthetischen Testbestand");
  const { outputFiles } = await build({
    entryPoints: [entry, "src/style.css"],
    bundle: true,
    write: false,
    outdir: "test-results",
    loader: { ".woff2": "dataurl" },
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "testbestand",
        setup(builder) {
          if (!fixture) return;
          if (options)
            builder.onLoad(
              { filter: /[\/]src[\/]model\.ts$/ },
              async ({ path }) => {
                const source = await readFile(path, "utf8");
                const anchor = 'id: "aktuell",';
                if (source.split(anchor).length !== 2)
                  throw Error("Testbestand: Datenstand nicht eindeutig");
                return {
                  contents: source.replace(
                    anchor,
                    anchor + "\n options: " + JSON.stringify(options) + ",",
                  ),
                  loader: "ts",
                  resolveDir: dirname(path),
                };
              },
            );
          builder.onLoad({ filter: /[\\/]atlas-2025-12-31\.json$/ }, () => ({
            contents: JSON.stringify(fixture),
            loader: "json",
          }));
          builder.onLoad({ filter: /[\\/]universe[\\/].*\.json$/ }, () => ({
            contents: "null",
            loader: "json",
          }));
          builder.onLoad({ filter: /[\\/]data[\\/].*\.json$/ }, () => ({
            contents: "{}",
            loader: "json",
          }));
        },
      },
    ],
  });
  await mount(page, outputFiles);
}

/** The bundled styles and script on a page set up like the built one. */
export async function mount(
  page: Page,
  outputFiles: { path: string; text: string }[],
  { style = (css: string) => css, root = "" } = {},
) {
  // Without the viewport meta a phone lays the page out 980 px wide.
  await page.setContent(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div>`,
  );
  if (root)
    await page
      .locator("#root")
      .evaluate((el, data) => el.setAttribute("data-graph", data), root);
  // Styles first: a canvas must not be drawn before the browser knows the font
  // it is meant to carry.
  for (const file of outputFiles)
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: style(file.text) });
  for (const file of outputFiles)
    if (!file.path.endsWith(".css"))
      await page.addScriptTag({ content: file.text });
}
