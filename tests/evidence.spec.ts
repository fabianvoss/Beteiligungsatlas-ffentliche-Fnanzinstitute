import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import snapshot from "../data/atlas-2025-12-31.json" with { type: "json" };

test("Ein Quellenkonflikt zeigt beide Fundstellen und hält die Quote offen", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Synthetischer Quellenkonflikt");
  const fixture = structuredClone(snapshot);
  Object.assign(fixture.relationships[0].capital, {
    evidence: [
      ...fixture.relationships[0].capital.evidence,
      {
        source: "bericht",
        location: "S. 1 · Testkonflikt",
        extract: "Alternativer Betrag im Test",
      },
    ],
    conflict: {
      question: "Welcher Betrag ist maßgeblich?",
      checks: {
        entity: "Derselbe Rechtsträger",
        asOf: "Derselbe Stichtag",
        basis: "Dasselbe Stammkapital",
        rounding: "Keine Rundungsdifferenz",
      },
    },
  });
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
        name: "Quellenkonflikt",
        setup(builder) {
          builder.onLoad({ filter: /atlas-2025-12-31\.json$/ }, () => ({
            contents: JSON.stringify(fixture),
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
  await page.getByRole("searchbox").fill("NORD/LB");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const panel = page.getByRole("dialog", { name: "Datenblatt" });
  const table = panel.getByRole("region", { name: "Eigentümer" });
  await expect(panel).toContainText("Quellenkonflikt in der Kapitalstruktur");
  await panel.getByRole("button", { name: "Alle Eigentümer anzeigen" }).click();
  await expect(
    table.getByRole("listitem").filter({ hasText: "HanBG" }),
  ).toContainText("offen");
  await expect(panel.getByRole("img", { name: /Kapitalstruktur/ })).toHaveCount(
    0,
  );
  await table.getByRole("button", { name: "Beziehung zu HanBG" }).click();
  const detail = page.getByRole("dialog", { name: "Detailansicht" });
  await expect(
    detail.getByRole("region", { name: "Verbindung" }),
  ).toContainText(/HanBG.*NORD\/LB/);
  const first = detail.getByRole("button", { name: "Wortlaut", exact: true });
  await expect(detail.getByRole("link").first()).toHaveAttribute(
    "href",
    /^https:/,
  );
  await first.click();
  await expect(detail.getByText(/Abruf /)).toBeVisible();
  await expect(detail.locator("q").first()).toBeVisible();
  await detail.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(first).toBeFocused();
  await detail.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(detail).toContainText("Welcher Betrag ist maßgeblich?");
  await expect(detail).toContainText("Keine Rundungsdifferenz");
  await detail.getByText("Nachweise zur Kapitalbeteiligung").click();
  await expect(detail.getByText("S. 1 · Testkonflikt")).toBeVisible();
  await expect(detail.getByText(/§ 3 Abs. 1/).first()).toBeVisible();
});
