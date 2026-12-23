import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const parts = (page: Page) => {
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const holdings = page.getByRole("group", { name: "Beteiligungen" });
  const panel = page.getByRole("dialog");
  return {
    network,
    holdings,
    panel,
    direct: holdings.getByRole("button", { name: "Unmittelbar" }),
    total: holdings.getByRole("button", { name: "Gesamt" }),
    /** The figure on the line between two institutions. */
    figure: (from: string, to: string) =>
      network.getByRole("button", { name: `${from} → ${to} · ` }),
    line: (from: string, to: string) =>
      network.locator(".edge").filter({
        has: page.locator("title", { hasText: `${from} → ${to} · ` }),
      }),
    node: (name: string) => network.getByRole("button", { name, exact: true }),
    async choose(name: string) {
      await page.getByRole("searchbox").fill(name);
      await page.getByRole("searchbox").press("Enter");
    },
  };
};
const dashes = (line: ReturnType<ReturnType<typeof parts>["line"]>) =>
  line
    .locator("path[marker-end]")
    .evaluate((path) => getComputedStyle(path).strokeDasharray);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("„Gesamt“ zeigt den Gesamtanteil von beiden Seiten und führt zum Rechenweg", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, direct, total, figure, line, panel, holdings } = parts(page);
  await expect(holdings).toHaveCount(0);
  await choose("Land Niedersachsen");
  const share = figure("Land Niedersachsen", "NORD/LB");
  await expect(share).toHaveText("9,12 %");
  await expect(direct).toHaveAttribute("aria-pressed", "true");
  await total.click();
  await expect(share).toHaveText("58,11 %");
  await expect(page.getByText("kann über 100 % liegen")).toBeVisible();
  // The switch stays when the focus changes and on the way back.
  await choose("NORD/LB");
  await expect(total).toHaveAttribute("aria-pressed", "true");
  await expect(share).toHaveText("58,11 %");
  await expect(figure("HanBG", "NORD/LB")).toHaveText("48,99 %");
  // The recorded relationship keeps its solid line.
  expect(await dashes(line("Land Niedersachsen", "NORD/LB"))).toBe("none");
  await page.getByRole("button", { name: /^Zurück/ }).click();
  await expect(total).toHaveAttribute("aria-pressed", "true");
  await share.click();
  await expect(panel.getByLabel("Wer hält Anteile?")).toHaveValue("ni");
  await expect(panel.getByLabel("An wem?")).toHaveValue("nordlb");
  await expect(panel).toContainText("9,12 % + 48,99 % ≈ 58,11 %");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await direct.click();
  await expect(share).toHaveText("9,12 %");
});

test("Eine nur mittelbare Beteiligung erscheint allein im Fokus und als gestrichelte Linie", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, direct, total, figure, line, node, panel } = parts(page);
  const computed = line("Freistaat Bayern", "BayernLB");
  await choose("Freistaat Bayern");
  await expect(computed).toHaveCount(0);
  await total.click();
  await expect(figure("Freistaat Bayern", "BayernLB")).toHaveText(
    "rund 80,17 %",
  );
  expect(await dashes(computed)).not.toBe("none");
  expect(await dashes(line("Freistaat Bayern", "BayernLB Holding AG"))).toBe(
    "none",
  );
  await expect(page.getByText("Gestrichelt: berechnet")).toBeVisible();
  await expect(node("BayernLB")).toBeInViewport();
  const point = await computed
    .locator("path[marker-end]")
    .evaluate((path: SVGPathElement) => {
      const p = path
        .getPointAtLength(path.getTotalLength() * 0.85)
        .matrixTransform(path.getScreenCTM()!);
      return { x: p.x, y: p.y };
    });
  await page.mouse.click(point.x, point.y);
  await expect(panel).toContainText("Mittelbar über BayernLB Holding AG");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await expect(computed).toHaveCount(0);
  await expect(direct).toHaveCount(0);
});

test("Beim Zurückschalten und Verlassen steht jede Institution wieder an ihrem Platz", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, direct, total, network, node } = parts(page);
  const places = () =>
    network
      .locator(".planet")
      .evaluateAll((nodes) =>
        nodes.map((n) => [n.getAttribute("aria-label"), n.style.cssText]),
      );
  // Mit mehr als 100 Institutionen zeichnet die Gesamtansicht Lichtpunkte.
  const picture = () =>
    network
      .locator("canvas")
      .evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
  await expect(network.locator("canvas")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const overview = await picture();
  await choose("LBBW");
  await expect(node("LBBW")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Vergrößern" }).click();
  const before = await places();
  await total.click();
  await expect(total).toHaveAttribute("aria-pressed", "true");
  expect(await places()).not.toEqual(before);
  await direct.click();
  await expect(direct).toHaveAttribute("aria-pressed", "true");
  await expect.poll(places).toEqual(before);
  await total.click();
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await expect(network.locator("canvas")).toBeVisible();
  await expect.poll(picture).toEqual(overview);
});

test("In dichten Netzen bleiben alle Zahlen und Institutionen erreichbar", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, total, network } = parts(page);
  for (const [name, figures] of [
    ["LBBW", 8],
    ["Land Baden-Württemberg", 6],
    ["L-Bank", 6],
    ["Austria Beteiligung", 6],
    ["SV Saar", 5],
    ["Helaba", 8],
  ] as const) {
    await choose(name);
    if ((await total.getAttribute("aria-pressed")) === "false")
      await total.click();
    const labels = network.locator(".quote:not(.unlabeled)");
    await expect(labels).toHaveCount(figures);
    for (const item of [
      ...(await labels.all()),
      ...(await network.locator(".planet:not(.fade)").all()),
    ]) {
      const exposed = await item.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        );
        return el.contains(hit);
      });
      expect(exposed, `${name}: ${await item.getAttribute("aria-label")}`).toBe(
        true,
      );
    }
  }
});

test("Entfernte Zwischengesellschaften rücken fließend heran", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  const { choose, total, node } = parts(page);
  await choose("SV Saar");
  await expect(total).toBeEnabled();
  const company = node("SRV GmbH & Co. KG");
  await expect(company).toBeAttached();
  const samples = await company.evaluate(async (el) => {
    // The way may run in any direction, depending on where the layout puts it.
    const at = () => {
      const { x, y } = el.getBoundingClientRect();
      return `${x} ${y}`;
    };
    const frame = () => new Promise(requestAnimationFrame);
    // Let the preceding change of focus come to rest first.
    const rest = async () => {
      const seen = [at()];
      while (seen.length < 10 || seen.slice(-10).some((p) => p !== seen.at(-1)))
        (await frame(), seen.push(at()));
      return seen;
    };
    await rest();
    const start = at();
    const button = [...document.querySelectorAll("button")].find(
      (b) => b.textContent === "Gesamt",
    )!;
    button.click();
    while (at() === start) await frame();
    return [start, ...(await rest())].map((p) => p.split(" ").map(Number));
  });
  const [from, to] = [samples[0], samples.at(-1)!];
  const apart = (a: number[], b: number[]) =>
    Math.hypot(a[0] - b[0], a[1] - b[1]);
  expect(samples.some((p) => apart(p, from) > 5 && apart(p, to) > 5)).toBe(
    true,
  );
  await expect(company).toBeInViewport();
});

test("Offene Summen nennen den belegten Teil, nicht belegte Schritte sind gepunktet", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, total, figure, line, panel } = parts(page);
  await choose("Land Baden-Württemberg");
  await total.click();
  const share = figure("Land Baden-Württemberg", "LBBW");
  await expect(share).toHaveText("mindestensrund 26,88 %");
  await share.click();
  await expect(panel.locator(".open-step")).toContainText("Offene Stelle");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await choose("SVBW");
  await expect(figure("SVBW", "Austria Beteiligung")).toHaveText(
    "rund 27,02 %inkl. zugerechneter",
  );
  await choose("SV Saar");
  await expect(figure("SV Saar", "Sparkassen SRV")).toHaveText("offen");
  await expect(line("SV Saar", "Sparkassen SRV")).toHaveClass(/unproven/);
  await expect(line("Sparkassen SRV", "SRV Beteiligungs-GmbH")).toHaveClass(
    /unproven/,
  );
  await expect(page.getByText("Gepunktet: nicht belegt")).toBeVisible();
});

test("Treuhand steht neben dem eigenen Kapital, Mitgliedschaften tragen keine Prozentwerte", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, total, figure, network, panel } = parts(page);
  await choose("DSGV e.V.");
  await total.click();
  const trust = figure("DSGV e.V.", "Helaba");
  await expect(trust).toHaveText("über Treuhänder4,11 %");
  await expect(network.locator(".quote").filter({ hasText: "%" })).toHaveCount(
    1,
  );
  await trust.click();
  await expect(panel).toContainText("Kein Anteil erfasst");
  const entrusted = panel.getByRole("region", { name: "Über Treuhänder" });
  await expect(entrusted).toContainText("nicht als eigenes Kapital");
  await entrusted
    .getByRole("button", { name: "FIDES Beta an Helaba 4,11 %" })
    .click();
  await expect(panel).toContainText("31.778.700,69 €");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await choose("Helaba");
  await expect(trust).toHaveText("über Treuhänder4,11 %");
  await expect(figure("FIDES Beta", "Helaba")).toHaveText("4,11 %");
});

test("Ohne mittelbare Beteiligung ist „Gesamt“ mit Begründung gesperrt", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, direct, total } = parts(page);
  await choose("Land Niedersachsen");
  await total.click();
  for (const [name, reason] of [
    ["Kreissparkasse Kusel", "Kein Anteil erfasst."],
    ["Stadt Stuttgart", null],
    ["Land Hessen", "Keine mittelbare Beteiligung erfasst."],
  ] as const) {
    await choose(name);
    if (reason) {
      await expect(total).toBeDisabled();
      await expect(total).toHaveAccessibleDescription(reason);
      await expect(direct).toHaveAttribute("aria-pressed", "true");
    } else await expect(total).toHaveAttribute("aria-pressed", "true");
  }
  await choose("Land Niedersachsen");
  await page.getByText("Beziehungen filtern").click();
  await page
    .getByRole("checkbox", { name: "Kapitalbeteiligung", exact: true })
    .uncheck();
  await expect(total).toBeDisabled();
  await expect(total).toHaveAccessibleDescription(
    "Kapitalbeteiligungen sind ausgeblendet.",
  );
});

test("Der Schalter und die Zahlen lassen sich mit der Tastatur bedienen", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, direct, total, figure, line, panel } = parts(page);
  await choose("Freistaat Bayern");
  await direct.focus();
  await page.keyboard.press("Tab");
  await expect(total).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(total).toHaveAttribute("aria-pressed", "true");
  await expect(total).toBeFocused();
  const share = figure("Freistaat Bayern", "BayernLB");
  await share.focus();
  // The chain behind the figure stands out.
  await expect(line("BayernLB Holding AG", "BayernLB")).toHaveClass(/traced/);
  await page.keyboard.press("Enter");
  await expect(panel).toContainText("Beteiligung berechnen");
  await page.keyboard.press("Escape");
  await expect(share).toBeFocused();
});

test("Im historischen Stand begründet der Schalter, dass nichts zu rechnen ist", async ({
  page,
}) => {
  const historical = new URL(url);
  historical.searchParams.set("datenstand", "nordlb-2025-12-31");
  await page.goto(historical.href);
  const { choose, total, figure } = parts(page);
  await choose("NORD/LB");
  await expect(total).toBeDisabled();
  await expect(total).toHaveAccessibleDescription(
    "Keine mittelbare Beteiligung erfasst.",
  );
  await expect(figure("Land Niedersachsen", "NORD/LB")).toHaveText("9,12 %");
});

test("Anteile am Zweckverband stehen an der Linie, im Profil und zählen bei „Gesamt“ bis zur Sparkasse", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, total, figure, line, panel } = parts(page);
  const [district, city, zv, bank] = [
    "Landkreis Lüneburg",
    "Hansestadt Lüneburg",
    "Zweckverband Lüneburg",
    "Sparkasse Lüneburg",
  ];
  await choose(zv);
  await expect(figure(district, zv)).toHaveText("60,00 %");
  await expect(figure(city, zv)).toHaveText("40,00 %");
  // Without a recorded share the line has no figure.
  await expect(figure(zv, bank)).toHaveText("");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const shares = panel.getByRole("region", { name: "Anteile am Zweckverband" });
  await expect(shares.getByRole("img")).toBeVisible();
  await expect(shares.locator("circle")).toHaveCount(2);
  await expect(shares.getByRole("row", { name: district })).toContainText(
    "60,00 %",
  );
  await expect(shares).toContainText("Die Stimmen können davon abweichen");
  await expect(panel).not.toContainText(/Kapital(?!beteiligung)|€/);
  await panel.getByRole("button", { name: "Schließen" }).click();

  await choose(district);
  await total.click();
  const share = figure(district, bank);
  await expect(share).toHaveText("60,00 %");
  expect(await dashes(line(district, bank))).not.toBe("none");
  await expect(figure(district, zv)).toHaveText("60,00 %");
  await share.click();
  await expect(panel.getByLabel("Ergebnis")).toContainText(
    "Anteil Landkreis Lüneburg an Sparkasse Lüneburg",
  );
  await expect(panel.getByLabel("Ergebnis")).toContainText(
    "Die Stimmen können davon abweichen",
  );
  // The only holder leaves no gap. What is not recorded can be unfolded.
  await expect(panel.getByLabel("Ergebnis")).not.toContainText(
    /soweit erfasst|Weitere Beteiligte/,
  );
  await panel.getByText("Zur alleinigen Trägerschaft").click();
  await expect(panel.getByLabel("Ergebnis")).toContainText(
    "Ob neben dem alleinigen Träger jemand Kapital hält, ist nicht erfasst.",
  );
  const path = panel.getByRole("listitem", { name: "Mittelbar über " + zv });
  await expect(path).toContainText("60,00 % × 100 % = 60,00 %");
  await expect(path).toContainText("Anteil am Zweckverband");
  await expect(path).toContainText("Alleinige Trägerschaft");
  for (const [i, extract] of [
    "Landkreis Lüneburg mit 60 %",
    "Träger (§§ 5, 30 NSpG) ist der Sparkassenzweckverband Lüneburg.",
  ].entries()) {
    await path.getByText("Nachweise").nth(i).click();
    await expect(path).toContainText(extract);
  }
  await panel.getByRole("button", { name: "Schließen" }).click();

  await choose(bank);
  await expect(figure(zv, bank)).toHaveText("100 %");
  await expect(figure(city, bank)).toHaveText("40,00 %");
});

test("Ausgeblendete Mitgliedschaften und Trägerschaften zählen bei „Gesamt“ nicht mit", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, total, figure } = parts(page);
  await choose("Landkreis Lüneburg");
  await total.click();
  const share = figure("Landkreis Lüneburg", "Sparkasse Lüneburg");
  await expect(share).toBeVisible();
  await page.getByText("Beziehungen filtern").click();
  const kind = (name: string) =>
    page.getByRole("checkbox", { name, exact: true });
  await kind("Kapitalbeteiligung").uncheck();
  await expect(share).toBeVisible();
  await kind("Trägerschaft").uncheck();
  await expect(share).toHaveCount(0);
  await expect(total).toHaveAccessibleDescription(
    "Trägerschaften sind ausgeblendet.",
  );
  await kind("Mitgliedschaft").uncheck();
  await expect(total).toHaveAccessibleDescription(
    "Mitgliedschaften und Trägerschaften sind ausgeblendet.",
  );
});

test("Als Bruch festgelegte Anteile stehen im Profil und im Rechenweg im Wortlaut", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, figure, total, panel } = parts(page);
  const [city, zv] = ["Landkreis Wittmund", "Zweckverband LeerWittmund"];
  await choose(zv);
  await expect(figure(city, zv)).toHaveText("33,33 %");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel.getByRole("row", { name: city })).toContainText(
    "6/18 (33,33 %)",
  );
  await panel.getByRole("button", { name: "Schließen" }).click();
  await choose(city);
  await total.click();
  await figure(city, "Sparkasse LeerWittmund").click();
  const path = panel.getByRole("listitem", { name: /^Mittelbar/ });
  await expect(path).toContainText("6/18 (33,33 %)");
  await expect(path).toContainText("6/18 × 100 % ≈ 33,33 %");
});
