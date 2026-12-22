import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import { partialExample } from "./example.ts";

test("Profile folgen der ausgewählten Institution auch ohne Referenzbank", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  const fixture = partialExample();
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
  const panel = page.getByRole("dialog");
  const search = page.getByRole("searchbox");
  const open = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
  };
  await open("Holding");
  const table = panel.getByRole("table");
  await expect(table).toContainText("100,00 €");
  await panel.getByRole("button", { name: "Bank A", exact: true }).click();
  await expect(panel).toContainText("teilweise");
  await expect(
    panel.getByRole("button", { name: "Beziehung zu Land" }).first(),
  ).toHaveText("Trägerschaft");
  await expect(table).toContainText("offen");
  await expect(table).toContainText("75,00 %");
  await expect(table).not.toContainText("100,00 %");
  await expect(panel.getByRole("img")).toHaveCount(0);
  await panel.getByRole("button", { name: "Zurück" }).click();
  await panel.getByRole("button", { name: "Bank B", exact: true }).click();
  await expect(table).toContainText("200,00 €");
  await expect(panel.getByRole("img")).toHaveCount(1);
  await table.getByRole("button", { name: "Beziehung zu Holding" }).click();
  await expect(panel).toContainText("200,00 € von 200,00 €");
  await expect(panel).not.toContainText("Trägerschaft");
  await page.keyboard.press("Escape");
  await open("Verband");
  await expect(panel).toContainText("Kapitalstruktur noch nicht erfasst");
  await expect(table).toHaveCount(0);
});
