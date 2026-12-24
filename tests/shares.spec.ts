import { test, expect, type Page } from "@playwright/test";
import { toggleFilters } from "./controls.ts";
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
  const panel = page.getByRole("dialog");
  return {
    panel,
    holder: panel.getByLabel("Wer hält Anteile?"),
    target: panel.getByLabel("An wem?"),
    result: panel.getByRole("region", { name: "Ergebnis" }),
    paths: panel.getByRole("listitem", { name: /^(Unmittelbar|Mittelbar)/ }),
  };
};

/** The free choice of two institutions is reached from any profile with holdings. */
async function openCalculation(page: Page, from = "NORD/LB") {
  const search = page.getByRole("searchbox");
  await search.fill(from);
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const { panel, holder, target } = parts(page);
  await panel.getByRole("button", { name: "Beteiligung berechnen" }).click();
  await panel.getByRole("button", { name: "Auswahl zurücksetzen" }).click();
  await expect(holder).toHaveValue("");
  await expect(target).toHaveValue("");
}

test("Der Anteil Niedersachsens an der NORD/LB ist mit jedem Pfad nachvollziehbar", async ({
  page,
}) => {
  await page.goto(url);
  await openCalculation(page);
  const { panel, holder, target, result, paths } = parts(page);
  await holder.focus();
  await holder.selectOption({ label: "Land Niedersachsen" });
  await expect(holder).toBeFocused();
  await target.selectOption({ label: "NORD/LB" });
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
    // "NORD/LB" alone would also match "NORD/LB Luxembourg".
    await section
      .getByRole("button", { name: new RegExp(`^${other} \\d`) })
      .click();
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
  await openCalculation(page);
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

  await holder.selectOption("svn");
  await target.selectOption("helaba");
  await expect(result).toContainText("Kein Anteil erfasst");
  await expect(paths).toHaveCount(0);
  const institutional = panel.getByRole("region", {
    name: "Institutionelle Verbindungen",
  });
  await expect(institutional).toContainText("Mitgliedschaft");
  await expect(institutional).toContainText("Treuhand");
  await expect(institutional).toContainText(
    "Beziehungen ohne festgelegten Anteil. Sie zählen in der Rechnung nicht mit.",
  );

  await holder.selectOption("nordlb");
  await target.selectOption("ni");
  await panel.getByRole("button", { name: "Richtung tauschen" }).click();
  await expect(result).toContainText("58,11 %");
});

test("Einordnungen stehen am Schritt, Treuhand auch beim Ergebnis", async ({
  page,
}) => {
  await page.goto(url);
  await openCalculation(page);
  const { panel, holder, target, result, paths } = parts(page);
  await holder.selectOption("svbw");
  await target.selectOption("lbbw");
  await expect(result).toContainText("40,53 %");
  const note =
    "direkt von Mitgliedssparkassen aufgebrachte Teile der Quote dem SVBW zu";
  await expect(paths).toContainText(note);
  await expect(result).not.toContainText(note);
  await holder.selectOption("alpha");
  await target.selectOption("helaba");
  await expect(result).toContainText("Der Rechenweg enthält eine Einordnung");
  await expect(paths).toContainText(
    "Treuhandschaft für die Sparkassen-Regionalverbände",
  );
  await holder.selectOption("beta");
  await expect(result).toContainText(
    "FIDES Beta handelt für DSGV e.V. als Treuhänder.",
  );
  await expect(paths).toContainText(
    "wirtschaftlich zuzurechnen sind, ist ungeklärt",
  );
  // The own 50 % of this holder have nothing to do with the trustee.
  await holder.selectOption("sgvht");
  await expect(result).toContainText("50,00 %");
  await expect(result).not.toContainText("Treuhänder");
  await expect(
    panel.getByRole("region", { name: "Institutionelle Verbindungen" }),
  ).toContainText("FIDES Beta handelt für DSGV e.V. als Treuhänder.");
  await holder.selectOption("dsgv-ev");
  await expect(result).toContainText("Kein Anteil erfasst");
  await expect(result).toContainText(
    "Wem die von FIDES Beta gehaltenen Anteile wirtschaftlich zuzurechnen sind, ist ungeklärt.",
  );
});

test("Zugerechnete Anteile in der LBBW-Quote des SVBW sind in Liste, Rechnung, Beziehung und Profil erkennbar", async ({
  page,
}) => {
  await page.goto(url);
  await openCalculation(page);
  const { panel, holder, target, result, paths } = parts(page);
  await holder.selectOption("svbw");
  const list = panel.getByRole("region", { name: "Gesamtanteile" });
  for (const [name, value] of [
    ["LBBW", "40,53 %"],
    ["Austria Beteiligung", "27,02 %"],
    ["BWK", "16,21 %"],
    ["LBBW Berlin Beteiligungs-AG", "40,53 %"],
  ])
    await expect(
      list.getByRole("button", {
        name: `SVBW an ${name} inkl. zugerechneter ${value}`,
        exact: true,
      }),
    ).toBeVisible();
  await target.selectOption("lbbw");
  const marker =
    "Die veröffentlichte Quote SVBW an LBBW kann Anteile anderer enthalten, die nur zugerechnet sind.";
  await expect(result).toContainText(
    "Gesamt, einschließlich zugerechneter Anteile40,53 %",
  );
  await expect(result).toContainText(
    "Unmittelbarnicht gesondert veröffentlicht",
  );
  await expect(result).toContainText(marker);
  await expect(paths).toContainText("Unmittelbar und zugerechnet");
  await paths.getByRole("button", { name: "Beziehung SVBW zu LBBW" }).click();
  await expect(panel).toContainText(marker);
  await panel.getByText("Nachweise zum Umfang der Quote").click();
  await expect(panel.getByRole("article").first()).toBeVisible();
  await expect(panel).toContainText("werden diese Anteile ihm zugerechnet");
  await panel.getByRole("button", { name: "LBBW", exact: true }).click();
  await expect(panel.getByRole("table")).toContainText("40,53 %");
  await expect(panel).toContainText(marker);
});

test("Die L-Bank-Quote an der BWK zählt als Mindestwert, solange ihr Umfang ungeklärt ist", async ({
  page,
}) => {
  await page.goto(url);
  await openCalculation(page);
  const { panel, holder, target, result, paths } = parts(page);
  await holder.selectOption("lbank");
  await target.selectOption("bwk");
  await expect(result).toContainText("Mindestens belegt10,00 %");
  await expect(result).toContainText("Gesamtoffen");
  await expect(panel).not.toContainText("10,75 %");
  await expect(result).toContainText(
    "Die Quote L-Bank an BWK kann mittelbare Anteile schon enthalten",
  );
  await result.getByRole("button", { name: "Im Rechenweg zeigen" }).click();
  const openStep = panel.locator(".open-step");
  await expect(openStep).toBeFocused();
  await expect(openStep).toContainText("L-Bank");
  await expect(paths.nth(1)).toContainText(
    "Möglicherweise bereits enthalten in der Quote L-Bank an BWK. Zählt nicht zusätzlich.",
  );
  // Without another path the quote stands, its open question remains visible.
  await holder.selectOption("lbbw");
  await expect(result).toContainText("Gesamt, soweit erfasst40,00 %");
  await expect(paths).toContainText(
    "Ungeklärt ist, ob die veröffentlichte Quote LBBW an BWK auch mittelbar gehaltene Anteile enthält.",
  );
  await paths.getByRole("button", { name: "Beziehung LBBW zu BWK" }).click();
  await expect(panel).toContainText("Umfang der Quote");
  await expect(panel).not.toContainText("Nachweis fehlt");
});

test("Alleinige Beteiligungen lauten auf 100 %, mehrere offene Beteiligungen stehen in einem Satz", async ({
  page,
}) => {
  await page.goto(url);
  await openCalculation(page);
  const { panel, holder, target, result } = parts(page);
  await holder.selectOption("seg");
  await target.selectOption("bsk1818");
  await expect(result).toContainText("Gesamt100 %");
  await expect(result).not.toContainText("rund");
  await holder.selectOption("svsaar");
  await target.selectOption("saarlb");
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
    // Mutual holdings
    ["Kreis A", "Kreis C", "10/100"],
    ["Kreis A", "Kreis B", "50/100"],
    ["Kreis B", "Kreis C", "40/100"],
    ["Kreis C", "Kreis B", "20/100"],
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
    // The circle touches only a path that the quote may already contain
    ["Umweg A", "Umweg B", "50/100"],
    ["Umweg B", "Umweg C", "20"],
    ["Umweg B", "Umweg D", "10/100"],
    ["Umweg D", "Umweg B", "10/100"],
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

test("Kreis, Überschneidung, Widerspruch, Rundung und strittige Bezugsgröße sind am Schritt und im Ergebnis erklärt", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(page, synthetic);
  await openCalculation(page, "Kreis A");
  const { panel, holder, target, result, paths } = parts(page);
  const openStep = panel.locator(".open-step");
  const choose = async (name: string) => {
    await holder.selectOption(name + " A");
    await target.selectOption(name + " C");
  };

  await choose("Kreis");
  await expect(result).toContainText("Mindestens belegt30,00 %");
  await expect(result).toContainText(
    "sind wechselseitig aneinander beteiligt: Kreis B an Kreis C (40,00 %) und Kreis C an Kreis B (20,00 %)",
  );
  await expect(openStep).toHaveCount(1);
  await expect(openStep).toContainText("Offene Stelle");
  await expect(
    openStep.getByRole("button", { name: "Beziehung Kreis B zu Kreis C" }),
  ).toBeVisible();

  await choose("Summe");
  await expect(result).toContainText(
    "Mindestens belegt, einschließlich zugerechneter Anteile40,00 %",
  );
  await expect(result).toContainText(
    "kann zugerechnete Anteile schon enthalten",
  );
  await expect(paths.nth(1)).toContainText("Möglicherweise bereits enthalten");
  await expect(openStep).toContainText("Summe A an Summe C");

  await choose("Umweg");
  await expect(result).toContainText("Mindestens belegt40,00 %");
  const links = result.getByRole("button", { name: "Im Rechenweg zeigen" });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await link.click();
    await expect(panel.locator(".open-step:focus")).toBeInViewport();
  }

  await choose("Gruppe");
  await expect(result).toContainText("Mindestens belegt30,00 %");
  await expect(result).toContainText(
    "Der veröffentlichte Gruppenwert „Gruppe gesamt“ (5,00 %) passt nicht zu den belegten Einzelanteilen",
  );
  await expect(
    panel.getByRole("region", { name: "Veröffentlichte Zusammenfassung" }),
  ).toContainText("widerspricht den belegten Einzelanteilen");
  await expect(openStep).toContainText("Gruppe B an Gruppe C ist nicht belegt");
  await openStep.getByRole("button", { name: "Gruppe C", exact: true }).click();
  await panel.getByText("Rechenweg").click();
  await expect(panel).toContainText(
    "Der veröffentlichte Wert widerspricht den belegten Einzelanteilen.",
  );
  await panel.getByRole("button", { name: "Zurück" }).click();

  await choose("Rund");
  await expect(result).toContainText("Gesamt, soweit erfasst100,01 %");
  await expect(result).toContainText(
    "nur deshalb über 100 %, weil die veröffentlichten Quoten gerundet sind",
  );
  await expect(openStep).toHaveCount(0);

  await choose("Basis");
  await expect(result).toContainText("Zum Kapital von Basis C");
  await expect(result).toContainText("widersprechen sich die Quellen");
  await expect(openStep).toContainText("Stammkapital oder Haftkapital?");
  await openStep.getByText("Nachweise").click();
  await expect(openStep).toContainText("Tabelle 1");
  await expect(openStep).toContainText("Tabelle 2");
});

test("Der historische Datenstand nennt den Gruppenwert und die Grenze der erfassten Summe", async ({
  page,
}) => {
  const historical = new URL(url);
  historical.searchParams.set("datenstand", "nordlb-2025-12-31");
  await page.goto(historical.href);
  await openCalculation(page);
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
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Beteiligung berechnen" })
    .click();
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
  const { panel, holder, target, result, paths } = parts(page);
  await page.getByRole("searchbox").fill("Regionalverband");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const shares = panel.getByRole("region", { name: "Anteile am Verband" });
  await expect(shares).toContainText("noch nicht vollständig erfasst");
  await expect(shares.getByRole("img")).toHaveCount(0);
  await expect(shares.getByRole("row", { name: "Sparkasse A" })).toContainText(
    "38,89 %",
  );
  await expect(shares.getByRole("row", { name: "Sparkasse B" })).toContainText(
    "offen",
  );
  await panel.getByRole("button", { name: "Beteiligung berechnen" }).click();
  await target.selectOption("Landesbank");
  await holder.selectOption("Sparkasse A");
  await expect(result).toContainText("14,00 %");
  await expect(result).not.toContainText("rund");
  await expect(paths).toContainText("7/18 × 36,00 % = 14,00 %");
  await holder.selectOption("Sparkasse B");
  await expect(result).toContainText("Gesamtoffen");
  await expect(result).toContainText(
    "Der Anteil am Verband ist nicht belegt: Sparkasse B an Regionalverband.",
  );
  await expect(panel.locator(".open-step")).toContainText("Offene Stelle");
});

test("Die Grundlage der Rechnung steht an Beziehung, Ergebnis, Kreis und Filter", async ({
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
        ["Verband", "Tochter", "40/100"],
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
  const { panel, holder, target, result } = parts(page);
  await openCalculation(page, "Investor");
  await holder.selectOption("Land");
  await target.selectOption("Bank");
  await expect(result).toContainText("Kein Anteil erfasst");
  await expect(result).toContainText(
    "Land ist alleiniger Träger von Bank. Es zählt aber nur die Kapitalbeteiligung.",
  );
  await panel.getByRole("button", { name: "Beziehung Land zu Bank" }).click();
  await expect(panel).toContainText(
    "Es zählt aber nur die Kapitalbeteiligung.",
  );
  await expect(panel).not.toContainText("mit 100 %");
  await panel.getByRole("button", { name: "Zurück" }).click();

  await holder.selectOption("Stadt");
  await target.selectOption("Tochter");
  await expect(result).toContainText(
    "Tochter an Verband (Anteil am Verband 33,33 %)",
  );
  await expect(result).toContainText("Verband an Tochter (40,00 %)");
  // Only a Zweckverband is known to share out profit and assets that way.
  await expect(result).toContainText("Den Anteil legt die Satzung fest.");
  await expect(result).not.toContainText("Gewinn");
  await panel.getByRole("button", { name: "Schließen" }).click();

  const focus = async (name: string) => {
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("searchbox").press("Enter");
  };
  const toggle = page.getByRole("button", {
    name: "Mittelbare Beteiligungen anzeigen",
  });
  await focus("Stadt");
  await toggle.click();
  await expect(toggle).toHaveAccessibleDescription("Ohne Firma.");
  await toggleFilters(page);
  await page.getByRole("checkbox", { name: "Mitgliedschaft" }).uncheck();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAccessibleDescription(
    "Ohne Firma. Ohne Mitgliedschaften gerechnet.",
  );
  // These totals rest on capital alone, so the filter changes nothing here.
  await focus("Fonds");
  await expect(toggle).toHaveAccessibleDescription("Ohne Firma.");
});
