import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { choose, sightButton } from "./controls.ts";
import { collisions } from "./map.ts";
import snapshot from "../data/atlas-2025-12-31.json" with { type: "json" };

test("Abdeckung und historischer NORD/LB-Fall sind offline nachvollziehbar", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await page.getByRole("button", { name: /Datenstand/ }).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Niedersachsen, Sachsen-Anhalt");
  await expect(panel).toContainText("Landesbanken");
  await expect(panel).toContainText("Organrechte");
  await panel.getByRole("button", { name: /NORD\/LB · 31.12.2025/ }).click();
  await expect(panel).toContainText("Historischer Referenzfall");
  await expect(panel).toContainText("3.182.164.975,31 €");
  await expect(panel).toContainText("Berechnet · 58,11 %");
  await expect(panel).toContainText("Veröffentlicht · 58,11 %");
  const hanbg = panel
    .locator("details.proof")
    .filter({ hasText: "Nachweise · HanBG" });
  await hanbg.getByText("Nachweise · HanBG", { exact: true }).click();
  await expect(hanbg).toContainText("§ 3 Abs. 1");
  await expect(hanbg).toContainText("Dokumentstand 20.06.2025");
  await hanbg
    .getByText(/Dokumentstand/)
    .first()
    .click();
  await expect(hanbg).toContainText("Abruf 21.12.2026");
  await expect(hanbg).toContainText("Stichtag 31.12.2025");
  await panel.getByRole("button", { name: "Zurück" }).click();
  await expect(panel).toContainText("Datenstand und Abdeckung");
  await panel
    .getByRole("link", { name: "Historisches Beziehungsnetz öffnen" })
    .click();
  await expect(
    page.getByRole("button", { name: /Historischer Datenstand/ }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Beteiligungsnetz" })
      .getByRole("button", { name: "NORD/LB", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Historischer Datenstand/ }).click();
  await panel
    .getByRole("link", { name: "Zum aktuellen Beziehungsnetz" })
    .click();
  await expect(
    page.getByRole("button", { name: /Historischer Datenstand/ }),
  ).toHaveCount(0);
});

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

for (const [width, height] of [
  [393, 663],
  [761, 600],
  [1100, 700],
  [1264, 585],
  [2560, 1300],
])
  test(`Der Datenstand ist auch mit einer Auswahl zu sehen, bei ${width} × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const url = new URL(
      process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
    );
    await page.goto(url.href);
    await choose(page, "SV Saar");
    const record = page.getByRole("button", { name: /Datenstand/ });
    const zoom = page.getByRole("button", { name: "Verkleinern" });
    const filter = page.getByRole("button", { name: "Filter", exact: true });
    /** Nothing at the lower edge covers anything else there. */
    const apart = async () => {
      const boxes = await Promise.all(
        [record, zoom, filter].map((el) => el.boundingBox()),
      );
      const [first, ...others] = boxes.map((box) => box!);
      for (const other of others)
        expect(
          first.x >= other.x + other.width ||
            other.x >= first.x + first.width ||
            first.y >= other.y + other.height ||
            other.y >= first.y + first.height,
        ).toBe(true);
      expect(first.y + first.height).toBeLessThanOrEqual(height);
    };
    if (width > 760) {
      for (let sight = 0; sight < 3; sight++) {
        await apart();
        await sightButton(page).click();
      }
      await record.click();
      await expect(page.getByRole("dialog")).toContainText("Abdeckung");
    }
    // The old record warns on every screen.
    url.searchParams.set("datenstand", "nordlb-2025-12-31");
    await page.goto(url.href);
    await choose(page, "NORD/LB");
    await expect(record).toBeVisible();
    await expect(record).toContainText("Historischer Datenstand");
    await expect(page.getByText("Historischer Datenstand")).toBeVisible();
    expect(await collisions(page)).toEqual([]);
  });
