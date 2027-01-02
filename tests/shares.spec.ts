import { test, expect, type Page } from "@playwright/test";
import { calculation, settled, show, sightButton } from "./controls.ts";
import { pathToFileURL } from "node:url";
import {
  combinedStake,
  evidence,
  groupValue,
  snapshotOf,
  type Stake,
} from "./example.ts";
import { renderAtlas } from "./render.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const parts = (page: Page) => {
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  return {
    panel,
    result: panel.getByRole("region", { name: "Ergebnis" }),
    paths: panel.getByRole("listitem", { name: /^(Unmittelbar|Mittelbar)/ }),
  };
};

/** A search that starts over, with the panel of the previous step closed. */
async function choose(page: Page, name: string) {
  for (const name of ["Detailansicht", "Datenblatt"]) {
    const close = page
      .getByRole("dialog", { name })
      .getByRole("button", { name: "Schließen" });
    if (await close.count()) await close.click();
  }
  const search = page.getByRole("searchbox");
  await search.fill(name);
  await search.press("Enter");
  await settled(page);
}

/** The calculation behind an entry in the assets view of the sheet. */
async function fromProfile(page: Page, profile: string, row: string) {
  await choose(page, profile);
  await show(page, "Vermögen");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const button = sheet.getByRole("button", {
    name: "Beziehung zu " + row + " ·",
    exact: false,
  });
  if ((await button.count()) === 0) {
    for (const name of [
      "Alle Eigentümer als Liste",
      "Alle Eigentümer anzeigen",
      "Alle Beteiligungen anzeigen",
    ]) {
      const all = sheet.getByRole("button", { name });
      if (!(await all.count())) continue;
      await all.click();
      if (await button.count()) break;
      await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
    }
  }
  if (!(await button.count()))
    await sheet.getByText("Mehr", { exact: true }).click();
  await button.click();
  await page
    .getByRole("dialog", { name: "Detailansicht" })
    .getByRole("button", { name: "Rechenweg" })
    .click();
}

/** The calculation behind a figure in the net, which alone leads to a direct share. */
async function fromNet(page: Page, source: string, target: string) {
  await choose(page, source);
  await show(page, "Vermögen");
  const figure = page
    .getByRole("region", { name: "Beteiligungsnetz" })
    .getByRole("button", { name: `${source} → ${target} · ` });
  if (await figure.count()) await calculation(page, figure);
  else await fromProfile(page, source, target);
}

test("Der Anteil Niedersachsens an der NORD/LB ist mit jedem Pfad nachvollziehbar", async ({
  page,
}) => {
  await page.goto(url);
  await fromProfile(page, "NORD/LB", "Land Niedersachsen");
  const { panel, result, paths } = parts(page);
  await expect(result).toContainText("Gesamt, soweit erfasst58,11 %");
  await expect(result).toContainText("FIDES Delta, FIDES Gamma,");
  await expect(result).toContainText("Unmittelbar9,12 %");
  await expect(result).toContainText("Mittelbar48,99 %");
  await expect(paths).toHaveCount(2);
  await expect(paths.nth(0)).toContainText("290.107.107,31 €");
  await expect(paths.nth(1)).toContainText("über HanBG");
  await expect(paths.nth(1)).toContainText("315.978.000,00 €");
  await expect(paths.nth(1)).toContainText("1.559.057.868,59 €");
  await expect(paths.nth(1)).toContainText("100 % × 48,99 % ≈ 48,99 %");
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
  await expect(result).toContainText("Land Niedersachsen an NORD/LB");
  await expect(result).toContainText("58,11 %");
});

test("Profile führen von beiden Seiten zur Berechnung der mittelbaren Beteiligung", async ({
  page,
}) => {
  await page.goto(url);
  const { panel, result } = parts(page);
  for (const [term, other] of [
    ["NORD/LB", "Land Niedersachsen"],
    ["Land Niedersachsen", "NORD/LB"],
  ]) {
    await fromProfile(page, term, other);
    await expect(result).toContainText("Land Niedersachsen an NORD/LB");
    await expect(result).toContainText("Gesamt, soweit erfasst58,11 %");
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
});

test("Ein offener Schritt ergibt keine Gesamtsumme", async ({ page }) => {
  await page.goto(url);
  await fromProfile(page, "LBBW", "Land Baden-Württemberg");
  const { panel, result, paths } = parts(page);
  await expect(result).toContainText("Mindestens belegt26,88 %");
  await expect(result).toContainText("Gesamtoffen");
  await expect(result).toContainText(
    "Land Baden-Württemberg an Landesbeteiligungen BW",
  );
  await expect(
    paths.filter({ hasText: "zum Stichtag nicht belegt" }),
  ).toHaveCount(1);
  const openStep = panel.locator(".open-step");
  await expect(openStep).toHaveCount(1);
  await expect(openStep).toContainText("Offene Stelle");
  await expect(openStep).toContainText("Landesbeteiligungen BW");
  await result.getByRole("button", { name: "Im Rechenweg zeigen" }).click();
  await expect(openStep).toBeFocused();
  await expect(openStep).toBeInViewport();
  // The independent paths keep their inputs and references.
  await expect(paths.nth(0)).toContainText("870.573.351,77 €");
  await paths.nth(0).getByText("Nachweise").click();
  await expect(paths.nth(0)).toContainText("§ 3 Abs. 2 Buchst. b");
  await expect(paths.filter({ hasText: "über L-Bank" })).toContainText(
    "100 % × 12,14 % × 15,55 % ≈ 1,89 %",
  );
});

test("Einordnungen stehen am Schritt, Treuhand auch beim Ergebnis", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(url);
  const { panel, result, paths } = parts(page);
  await fromNet(page, "FIDES Gamma", "NORD/LB");
  await expect(result).toContainText("Der Rechenweg enthält eine Einordnung");
  // The Helaba and the SGVHT own shares in each other, by way of the
  // Frankfurter Sparkasse. What the Helaba so holds in itself is explained.
  await fromNet(page, "FIDES Alpha", "Helaba");
  await expect(result).toContainText("Gesamt, soweit erfasst4,45 %");
  await expect(result).toContainText("Unmittelbar4,11 %");
  await expect(paths).toContainText(
    "4,11 % ÷ (100 % − 7,77 %) ≈ 4,45 %Helaba hält über Frankfurter Sparkasse und SGVHT 7,77 % an sich selbst, das erhöht den Anteil der übrigen Eigentümer.",
  );
  await expect(result).toContainText(
    "FIDES Alpha handelt für Sparkassenstützungsfonds als Treuhänder.",
  );
  await expect(paths).toContainText(
    "Treuhandschaft für die Sparkassen-Regionalverbände",
  );
  await fromNet(page, "FIDES Beta", "Helaba");
  await expect(result).toContainText(
    "FIDES Beta handelt für Sicherungsreserve der Landesbanken als Treuhänder.",
  );
  await expect(paths).toContainText(
    "wirtschaftlich zuzurechnen sind, ist ungeklärt",
  );
  // The own 50 % of this holder have nothing to do with the trustee.
  await fromNet(page, "SGVHT", "Helaba");
  await expect(result).toContainText("50,00 %");
  await expect(result).not.toContainText("Treuhänder");
  const institutional = panel.getByRole("region", {
    name: "Institutionelle Verbindungen",
  });
  await expect(institutional).toContainText(
    "FIDES Beta handelt für Sicherungsreserve der Landesbanken als Treuhänder.",
  );
  await expect(institutional).toContainText("Mitgliedschaft");
  await expect(institutional).toContainText("Treuhand");
  await expect(institutional).toContainText(
    "Beziehungen ohne festgelegten Anteil. Sie zählen in der Rechnung nicht mit.",
  );
});

test("Zugerechnete Anteile in der LBBW-Quote des SVBW sind in Liste, besonderen Quoten, Beziehung und Profil erkennbar", async ({
  page,
}) => {
  await page.goto(url);
  await choose(page, "SVBW");
  await show(page, "Vermögen");
  const { panel } = parts(page);
  await page.getByRole("button", { name: "Besondere Quoten" }).click();
  await expect(panel).toContainText(
    "Rechtliche Gesamtquote mit zugerechneten Anteilen: 40,53 %. Eigenes wirtschaftliches Eigentum: offen.",
  );
  await panel.getByRole("button", { name: "Beziehung und Nachweise" }).click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  const marker =
    "Die veröffentlichte Quote SVBW an LBBW kann Anteile anderer enthalten, die nur zugerechnet sind.";
  await expect(panel).toContainText(marker);
  await panel.getByText("Nachweise zum Umfang der Quote").click();
  await expect(panel.getByRole("article").first()).toBeVisible();
  await expect(panel).toContainText("werden diese Anteile ihm zugerechnet");
  await expect(panel).toContainText(
    "direkt von Mitgliedssparkassen aufgebrachte Teile der Quote dem SVBW zu",
  );
  await panel.getByRole("button", { name: "LBBW", exact: true }).click();
  await show(page, "Unmittelbar");
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await expect(
    sheet.getByRole("group", { name: "Eigentümerring" }),
  ).toHaveCount(0);
  const reported = sheet.getByRole("button", { name: /Beziehung zu SVBW/ });
  await expect(reported).toContainText("40,53 %");
  await expect(reported).toContainText("zugerechneten Anteilen");
  await reported.click();
  const preview = panel.getByRole("region", { name: "Verbindung" });
  await expect(preview).toContainText("zugerechneten Anteilen");
  await expect(preview).not.toContainText("SVBW hält 40,53 %");
  await preview.getByRole("button", { name: "Wortlaut" }).click();
  await expect(panel.locator("q").first()).toBeVisible();
  await expect(panel.getByText(/Abruf /)).toBeVisible();
  await panel.getByRole("button", { name: "Zurück", exact: true }).click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText(marker);
});

test("Bei der BWK stehen die belegte unmittelbare L-Bank-Quote und ihr mittelbarer Anteil getrennt", async ({
  page,
}) => {
  await page.goto(url);
  await fromProfile(page, "BWK", "L-Bank");
  const { panel, result, paths } = parts(page);
  await expect(result).toContainText("Gesamt, soweit erfasst10,75 %");
  await expect(result).toContainText("Unmittelbar10,00 %");
  await expect(result).toContainText("Mittelbar0,75 %");
  await expect(paths).toHaveCount(2);
  await expect(paths.nth(0)).toContainText("getrennte Gesellschafter");
  await expect(paths.nth(1)).toContainText(
    "über Landesbeteiligungen BW und LBBW",
  );
  // The LBBW quote is a direct holding.
  await expect(panel).not.toContainText("Quote LBBW an BWK auch mittelbar");
  await paths.getByRole("button", { name: "Beziehung LBBW zu BWK" }).click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText("Unmittelbar gehalten");
  await expect(panel).not.toContainText("Umfang der Quote");
});

test("Alleinige Beteiligungen lauten auf 100 %, mehrere offene Beteiligungen stehen in einem Satz", async ({
  page,
}) => {
  await page.goto(url);
  await fromProfile(page, "BSK 1818 AG", "SEG");
  const { panel, result } = parts(page);
  await expect(result).toContainText("Gesamt100 %");
  await expect(result).not.toContainText("rund");
  await fromProfile(page, "SaarLB", "SV Saar");
  await expect(result.getByRole("listitem")).toHaveCount(1);
  const links = result.getByRole("listitem").getByRole("button");
  await expect(links).toHaveCount(5);
  for (const link of await links.all()) {
    await link.click();
    const step = panel.locator(".open-step:focus");
    await expect(step).toBeInViewport();
    const [holding, company] = (await link.innerText()).split(" an ");
    await expect(step).toContainText(holding);
    await expect(step).toContainText(company);
  }
});

const disputed = {
  value: "Stammkapital",
  evidence: [...evidence, { ...evidence[0], location: "Tabelle 2" }],
  conflict: {
    question: "Stammkapital oder Haftkapital?",
    checks: {
      entity: "Derselbe Rechtsträger",
      asOf: "Derselbe Stichtag",
      basis: "Zwei Bezugsgrößen",
      rounding: "Keine Rundungsfrage",
    },
  },
};
const synthetic = snapshotOf(
  [
    // Mutual holdings, not all of them published
    ["Kreis A", "Kreis C", "10/100"],
    ["Kreis A", "Kreis B", "50/100"],
    ["Kreis B", "Kreis C", "40/100"],
    ["Kreis C", "Kreis B", null],
    // A summary below a proven single share
    ["Gruppe A", "Gruppe C", "30"],
    ["Gruppe A", "Gruppe B", "100/100"],
    ["Gruppe B", "Gruppe C", null],
    // Rounded quotes above the whole
    ["Rund A", "Rund C", "66.67"],
    ["Rund A", "Rund B", "100/100"],
    ["Rund B", "Rund C", "33.34"],
    // A combined quote beside a path it may contain
    ["Summe A", "Summe B", "50/100"],
    ["Summe B", "Summe C", "20"],
    ["Basis A", "Basis C", "40"],
    ["Basis X", "Basis A", "100/100"],
    // The circle touches only a path that the quote may already contain
    ["Umweg A", "Umweg B", "50/100"],
    ["Umweg B", "Umweg C", "20"],
    ["Umweg B", "Umweg D", "10/100"],
    ["Umweg D", "Umweg B", null],
  ] satisfies Stake[],
  {
    relationships: [
      ...combinedStake("Summe A", "Summe C", 4000, "zugerechnete Anteile")
        .relationships,
      ...combinedStake("Umweg A", "Umweg C", 4000, "ungeklärt").relationships,
    ],
    groups: [
      groupValue("Gruppe gesamt", ["Gruppe A", "Gruppe B"], 500, "Gruppe C"),
    ],
    structure: { "Rund C": "vollständig" },
    institution: { "Basis C": { capitalBasis: disputed } },
  },
);

test("Kreis, Überschneidung, Widerspruch und Rundung sind am Schritt und im Ergebnis erklärt", async ({
  page,
}) => {
  test.setTimeout(60_000);
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(page, synthetic);
  const { panel, result, paths } = parts(page);
  const openStep = panel.locator(".open-step");
  const calculate = (name: string) =>
    fromProfile(page, `${name} C`, `${name} A`);

  await calculate("Kreis");
  await expect(result).toContainText("Mindestens belegt30,00 %");
  await expect(result).toContainText(
    "sind wechselseitig aneinander beteiligt: Kreis B an Kreis C (40,00 %) und Kreis C an Kreis B (offen)",
  );
  await expect(openStep).toHaveCount(1);
  await expect(openStep).toContainText("Offene Stelle");
  await expect(
    openStep.getByRole("button", { name: "Beziehung Kreis B zu Kreis C" }),
  ).toBeVisible();

  await calculate("Summe");
  await expect(result).toContainText(
    "Mindestens belegt, einschließlich zugerechneter Anteile40,00 %",
  );
  await expect(result).toContainText(
    "kann zugerechnete Anteile schon enthalten",
  );
  await expect(paths.nth(1)).toContainText("Möglicherweise bereits enthalten");
  await expect(openStep).toContainText("Summe A an Summe C");

  await calculate("Umweg");
  await expect(result).toContainText("Mindestens belegt40,00 %");
  const links = result.getByRole("button", { name: "Im Rechenweg zeigen" });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await link.click();
    await expect(panel.locator(".open-step:focus")).toBeInViewport();
  }

  await calculate("Gruppe");
  await expect(result).toContainText("Mindestens belegt30,00 %");
  await expect(result).toContainText(
    "Der veröffentlichte Gruppenwert „Gruppe gesamt“ (5,00 %) passt nicht zu den belegten Einzelanteilen",
  );
  await expect(
    panel.getByRole("region", { name: "Veröffentlichte Zusammenfassung" }),
  ).toContainText("widerspricht den belegten Einzelanteilen");
  await expect(openStep).toContainText("Gruppe B an Gruppe C ist nicht belegt");
  await openStep.getByRole("button", { name: "Gruppe C", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  if (
    await sheet
      .getByRole("heading", { name: "Eigentümer", level: 2, exact: true })
      .isVisible()
  )
    await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(
    sheet.getByRole("region", { name: "Gruppe gesamt" }),
  ).toContainText(
    "Die veröffentlichte Gruppenquote widerspricht den belegten Einzelanteilen.",
  );
  await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(result).toContainText("Mindestens belegt30,00 %");

  await calculate("Rund");
  await expect(result).toContainText("Gesamt, soweit erfasst100,01 %");
  await expect(result).toContainText(
    "nur deshalb über 100 %, weil die veröffentlichten Quoten gerundet sind",
  );
  await expect(openStep).toHaveCount(0);
});

test("Eine strittige Bezugsgröße ist am Schritt und im Ergebnis erklärt", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(page, synthetic);
  const { panel, result } = parts(page);
  const openStep = panel.locator(".open-step");
  // The incomplete Basis A remains the owner at the target's end of the net.
  await fromProfile(page, "Basis X", "Basis C");
  await expect(result).toContainText("Zum Kapital von Basis C");
  await expect(result).toContainText("widersprechen sich die Quellen");
  await expect(openStep).toContainText("Stammkapital oder Haftkapital?");
  await openStep.getByText("Nachweise").click();
  await expect(openStep).toContainText("Tabelle 1");
  await expect(openStep).toContainText("Tabelle 2");
});

test("Ein Treuhänderanteil steht neben dem eigenen Kapital und führt zu seiner Rechnung", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(
    page,
    snapshotOf(
      [
        ["Geber", "Mitte", "100/100"],
        ["Mitte", "Ziel", "10/100"],
        ["Hand", "Ziel", "30/100"],
      ],
      {
        relationships: [
          {
            id: "Geber-Hand",
            source: "Geber",
            target: "Hand",
            role: { value: "Treuhand", evidence },
          },
        ],
      },
    ),
  );
  await fromProfile(page, "Ziel", "Geber");
  const { panel, result } = parts(page);
  await expect(
    result.filter({ hasText: "Kapitalanteil Geber an Ziel" }),
  ).toContainText("10,00 %");
  const entrusted = panel.getByRole("region", { name: "Über Treuhänder" });
  await expect(entrusted).toContainText("nicht als eigenes Kapital");
  await entrusted.getByRole("button", { name: "Hand an Ziel 30,00 %" }).click();
  await panel.getByRole("button", { name: "Rechenweg" }).click();
  await expect(
    result.filter({ hasText: "Kapitalanteil Hand an Ziel" }),
  ).toContainText("30,00 %");
});

test("Fehlende Anteile an einem Verband bleiben offen, im Profil und in der Rechnung", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  const member = (source: string, share?: string) => ({
    id: source + "-Verband",
    source,
    target: "Regionalverband",
    role: { value: "Mitgliedschaft", evidence },
    ...(share ? { associationShare: { value: share, evidence } } : {}),
  });
  await renderAtlas(
    page,
    snapshotOf([["Regionalverband", "Landesbank", "36/100"]], {
      relationships: [
        member("Sparkasse A", "7/18"),
        member("Sparkasse B"),
        member("Sparkasse C"),
      ],
      institution: { Regionalverband: { kind: "Verband" } },
    }),
  );
  const { panel, result, paths } = parts(page);
  await choose(page, "Regionalverband");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const shares = sheet.getByRole("region", { name: "Eigentümer" });
  await expect(shares).toContainText("noch nicht vollständig erfasst");
  await sheet
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await expect(
    shares.getByRole("button", { name: /Beziehung zu Sparkasse A/ }),
  ).toContainText("38,89 %");
  await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  const memberWithOpenShare = sheet
    .getByRole("region", { name: "Mitglieder" })
    .getByRole("button", { name: /Beziehung zu Sparkasse B/ });
  await expect(memberWithOpenShare).toContainText("Verbandsanteil offen");
  await memberWithOpenShare.click();
  await expect(panel.getByRole("region", { name: "Verbindung" })).toContainText(
    "Verbandsanteil offen",
  );
  // The regional association remains the owner at the bank's end of the net.
  await fromProfile(page, "Sparkasse A", "Landesbank");
  await expect(result).toContainText("14,00 %");
  await expect(result).not.toContainText("rund");
  await expect(paths).toContainText("7/18 × 36,00 % = 14,00 %");
  await fromProfile(page, "Sparkasse B", "Landesbank");
  await expect(result).toContainText("Gesamtoffen");
  await expect(result).toContainText(
    "Der Anteil am Verband ist nicht belegt: Sparkasse B an Regionalverband.",
  );
  await expect(panel.locator(".open-step")).toContainText("Offene Stelle");
});

test("Die Grundlage der Rechnung steht an Beziehung, Ergebnis und Kreis", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  const role = (value: string) => ({ value, evidence });
  await renderAtlas(
    page,
    snapshotOf(
      [
        ["Investor", "Holding", "50/100"],
        ["Holding", "Bank", "100/100"],
        ["Verband", "Tochter", null],
        ["Holding", "Tochter", "60/100"],
        ["Fonds", "Firma", "50/100"],
        ["Stadt", "Firma", "50/100"],
        ["Firma", "Werk", "50/100"],
      ],
      {
        relationships: [
          {
            id: "Land-Bank",
            source: "Land",
            target: "Bank",
            role: role("Trägerschaft"),
            soleHolder: true,
          },
          {
            id: "Tochter-Verband",
            source: "Tochter",
            target: "Verband",
            role: role("Mitgliedschaft"),
            associationShare: { value: "1/3", evidence },
          },
          {
            id: "Stadt-Verband",
            source: "Stadt",
            target: "Verband",
            role: role("Mitgliedschaft"),
            associationShare: { value: "2/3", evidence },
          },
        ],
        institution: { Verband: { kind: "Verband" } },
      },
    ),
  );
  const { panel, result } = parts(page);
  await choose(page, "Bank");
  await page
    .getByRole("region", { name: "Beteiligungsnetz" })
    .getByRole("button", { name: "Land → Bank · " })
    .click();
  await panel.getByRole("button", { name: "Besonderheiten" }).click();
  await expect(panel).toContainText(
    "Es zählt aber nur die Kapitalbeteiligung.",
  );
  await expect(panel).not.toContainText("mit 100 %");

  await fromProfile(page, "Stadt", "Tochter");
  await expect(result).toContainText(
    "Tochter an Verband (Anteil am Verband 33,33 %)",
  );
  await expect(result).toContainText("Verband an Tochter (offen)");
  // Only a Zweckverband is known to share out profit and assets that way.
  await expect(result).toContainText("Den Anteil legt die Satzung fest.");
  await expect(result).not.toContainText("Gewinn");
  await panel.getByRole("button", { name: "Schließen" }).click();

  const toggle = sightButton(page);
  const hint = "Rechnerischer Anteil, kein Anspruch auf Auszahlung.";
  await choose(page, "Stadt");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(`Ohne Firma. ${hint}`);
  await expect(page.getByTitle("Beziehungen filtern")).toHaveCount(0);
  await choose(page, "Fonds");
  await expect(toggle).toHaveAccessibleDescription(`Ohne Firma. ${hint}`);
});
