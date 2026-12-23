import type { Page } from "@playwright/test";
import { build } from "esbuild";

/** The whole application on a synthetic snapshot instead of the published data. */
export async function renderAtlas(page: Page, fixture: object) {
  const { outputFiles } = await build({
    entryPoints: ["src/app.tsx", "src/style.css"],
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
  await page.setContent('<div id="root"></div>');
  for (const file of outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
}
