import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const parts = (page: Page) => {
  const panel = page.getByRole("dialog");
  return {
    panel,
    holder: panel.getByLabel("Wer hält Anteile?"),
    target: panel.getByLabel("An wem?"),
    result: panel.getByRole("region", { name: "Ergebnis" }),
    paths: panel.getByRole("listitem", { name: /^(Unmittelbar|Mittelbar)/ }),
  };
};

test("Der Anteil Niedersachsens an der NORD/LB ist von der Karte aus mit jedem Pfad nachvollziehbar", async ({
  page,
}) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Beteiligung berechnen" }).click();
  const { panel, holder, target, result, paths } = parts(page);
  await holder.focus();
  await holder.selectOption({ label: "Land Niedersachsen" });
  await expect(holder).toBeFocused();
  await target.selectOption({ label: "NORD/LB" });
  await expect(result).toContainText("Gesamt, soweit erfasst58,11 %");
  await expect(result).toContainText("FIDES Delta und FIDES Gamma");
  await expect(result).toContainText("Unmittelbar9,12 %");
  await expect(result).toContainText("Mittelbar48,99 %");
  await expect(paths).toHaveCount(2);
  await expect(paths.nth(0)).toContainText("290.107.107,31 €");
  await expect(paths.nth(1)).toContainText("über HanBG");
  await expect(paths.nth(1)).toContainText("315.978.000,00 €");
  await expect(paths.nth(1)).toContainText("1.559.057.868,59 €");
  await expect(paths.nth(1)).toContainText("100,00 % × 48,99 % ≈ 48,99 %");
  await expect(panel).toContainText("9,12 % + 48,99 % ≈ 58,11 %");
  const summary = panel.getByRole("region", {
    name: "Veröffentlichte Zusammenfassung",
  });
  await expect(summary).toContainText("58,11 %");
  await expect(summary).toContainText("wird nicht addiert");
  await paths.nth(1).getByText("Nachweise").last().click();
  await expect(paths.nth(1).getByRole("link").first()).toBeVisible();
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await paths
    .nth(1)
    .getByRole("button", { name: "Beziehung HanBG zu NORD/LB" })
    .click();
  await expect(panel).toContainText("1.559.057.868,59 €");
  await panel.getByRole("button", { name: "Zurück" }).click();
  await expect(holder).toHaveValue("ni");
  await expect(target).toHaveValue("nordlb");
  await expect(result).toContainText("58,11 %");
});

test("Profile führen von beiden Seiten zur Berechnung der mittelbaren Beteiligung", async ({
  page,
}) => {
  await page.goto(url);
  const search = page.getByRole("searchbox");
  const { panel, holder, target, result } = parts(page);
  for (const [term, other] of [
    ["NORD/LB", "Land Niedersachsen"],
    ["Land Niedersachsen", "NORD/LB"],
  ]) {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    const section = panel.getByRole("region", {
      name: "Mittelbare Beteiligungen",
    });
    await section.getByRole("button", { name: other }).click();
    await expect(holder).toHaveValue("ni");
    await expect(target).toHaveValue("nordlb");
    await expect(result).toContainText("Gesamt, soweit erfasst58,11 %");
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
});

test("Ein offener Schritt und reine Mitgliedschaften ergeben keine Gesamtsumme", async ({
  page,
}) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Beteiligung berechnen" }).click();
  const { panel, holder, target, result, paths } = parts(page);
  await holder.selectOption("bw");
  await target.selectOption("lbbw");
  await expect(result).toContainText("Mindestens belegt26,88 %");
  await expect(result).toContainText("Gesamtoffen");
  await expect(result).toContainText(
    "Land Baden-Württemberg an Landesbeteiligungen BW",
  );
  await expect(
    paths.filter({ hasText: "zum Stichtag nicht belegt" }),
  ).toHaveCount(1);

  await holder.selectOption("svn");
  await target.selectOption("helaba");
  await expect(result).toContainText("Keine Kapitalbeteiligung erfasst");
  await expect(paths).toHaveCount(0);
  const institutional = panel.getByRole("region", {
    name: "Institutionelle Verbindungen",
  });
  await expect(institutional).toContainText("Mitgliedschaft");
  await expect(institutional).toContainText("Treuhand");
  await expect(institutional).toContainText("kein Kapitalanteil");

  await holder.selectOption("nordlb");
  await target.selectOption("ni");
  await panel.getByRole("button", { name: "Richtung tauschen" }).click();
  await expect(result).toContainText("58,11 %");
});

test("Einordnungen und Treuhand stehen bei Schritt und Ergebnis", async ({
  page,
}) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Beteiligung berechnen" }).click();
  const { holder, target, result, paths } = parts(page);
  await holder.selectOption("svbw");
  await target.selectOption("lbbw");
  await expect(result).toContainText("40,53 %");
  for (const place of [result, paths])
    await expect(place).toContainText(
      "direkt von Mitgliedssparkassen aufgebrachte Teile der Quote dem SVBW zu",
    );
  await holder.selectOption("alpha");
  await target.selectOption("helaba");
  await expect(paths).toContainText(
    "Treuhandschaft für die Sparkassen-Regionalverbände",
  );
  await holder.selectOption("beta");
  await expect(result).toContainText(
    "FIDES Beta handelt für DSGV e.V. als Treuhänder.",
  );
});

test("Der historische Datenstand nennt den Gruppenwert und die Grenze der erfassten Summe", async ({
  page,
}) => {
  const historical = new URL(url);
  historical.searchParams.set("datenstand", "nordlb-2025-12-31");
  await page.goto(historical.href);
  await page.getByRole("button", { name: "Beteiligung berechnen" }).click();
  const { panel, holder, target, result } = parts(page);
  await holder.selectOption("ni");
  await target.selectOption("nordlb");
  await expect(result).toContainText("Gesamt, soweit erfasst9,12 %");
  await expect(result).toContainText("HanBG");
  const summary = panel.getByRole("region", {
    name: "Veröffentlichte Zusammenfassung",
  });
  await expect(summary).toContainText("58,11 %");
  await expect(summary).toContainText("wird nicht addiert");
});

test("Die Startliste folgt der Auswahl und ist vom Ergebnis aus wieder erreichbar", async ({
  page,
}) => {
  await page.goto(url);
  const search = page.getByRole("searchbox");
  await search.fill("LBBW");
  await search.press("Enter");
  await page.getByRole("button", { name: "Beteiligung berechnen" }).click();
  const { panel, holder, target, result } = parts(page);
  const list = panel.getByRole("region", { name: "Gesamtanteile" });
  await expect(target).toHaveValue("lbbw");
  await expect(list.getByRole("button", { name: /SVBW/ })).toBeVisible();
  await expect(list).not.toContainText("NORD/LB");
  const open = list.getByRole("button", { name: /Land Baden-Württemberg/ });
  await expect(open).toBeHidden();
  await list.getByText("1 offener Gesamtanteil").click();
  await expect(open).toContainText("mindestens 26,88 %");
  await open.click();
  await expect(result).toContainText("Mindestens belegt26,88 %");
  await panel.getByRole("button", { name: "Auswahl zurücksetzen" }).click();
  await expect(holder).toHaveValue("");
  await expect(holder).toBeFocused();
  await expect(target).toHaveValue("");
  await expect(list).toContainText("Land Niedersachsen an NORD/LB");
});
