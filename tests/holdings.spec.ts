import { test, expect, type Page } from "@playwright/test";
import {
  backToNet,
  calculation,
  phone,
  show,
  sightButton,
  toggleFilters,
  wholeNet,
  zoom,
} from "./controls.ts";
import { pathToFileURL } from "node:url";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const parts = (page: Page) => {
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const panel = page.getByRole("dialog");
  return {
    network,
    panel,
    toggle: sightButton(page),
    /** All figures around the chosen institution. */
    figures: network.locator(".quote:not(.unlabeled)"),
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

/** What the view „Vermögen“ says beside its figures. */
const hint = "Rechnerischer Anteil, kein Anspruch auf Auszahlung.";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("Vermögen blendet die Holding aus und zeigt nur noch die Eigentümer dahinter", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, figures, line, node, network, panel } =
    parts(page);
  await expect(toggle).toHaveCount(0);
  await choose("BayernLB");
  await expect(toggle).toHaveAccessibleName("Ansicht: Unmittelbar");
  await expect(page.locator(".holdings p")).toHaveCount(0);
  await expect(figure("BayernLB Holding AG", "BayernLB")).toHaveText(
    "100,00 %",
  );
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    `Ohne BayernLB Holding AG. ${hint}`,
  );
  await expect(figures).toHaveCount(5);
  await expect(figure("Freistaat Bayern", "BayernLB")).toHaveText("80,17 %");
  await expect(figure("SVB", "BayernLB")).toHaveText("19,83 %");
  await expect(node("Freistaat Bayern")).toBeInViewport();
  await expect(network.locator(".planet:not(.fade)")).toHaveCount(6);
  // Only lines to the chosen institution remain.
  await expect(network.locator(".edge")).toHaveCount(5);
  expect(await dashes(line("SVB", "BayernLB"))).not.toBe("none");
  // A phone has no room for the key below the net and explains it in the help.
  const key = page.getByText("Gestrichelt: ganz oder teilweise mittelbar");
  if (phone(page)) {
    await expect(key).toBeHidden();
    await page.getByRole("button", { name: "Hilfe" }).click();
    await expect(panel).toContainText(
      "gestrichelte laufen ganz oder teilweise",
    );
    await panel.getByRole("button", { name: "Schließen" }).click();
  } else await expect(key).toBeVisible();

  await calculation(page, figure("Freistaat Bayern", "BayernLB"));
  const path = panel.getByRole("listitem", {
    name: "Mittelbar über BayernLB Holding AG",
  });
  await expect(path).toContainText("80,17 % × 100 % ≈ 80,17 %");
  await expect(path).toContainText("Freistaat Bayern");
  await expect(panel).not.toContainText("rund 80,17 %");
  await backToNet(page);
  await toggle.click();
  await expect(figures).toHaveCount(4);
  await wholeNet(page);
  await expect(toggle).toHaveCount(0);
});

test("Unmittelbare und mittelbare Anteile zählen zusammen und führen zum Rechenweg", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, figures, line, network, panel } = parts(page);
  await choose("Land Niedersachsen");
  const share = figure("Land Niedersachsen", "NORD/LB");
  await expect(share).toHaveText("9,12 %");
  await show(page, "Vermögen");
  await expect(share).toHaveText("58,11 %");
  await expect(toggle).toHaveAccessibleDescription(`Ohne HanBG. ${hint}`);
  // A Bank between two others remains.
  await expect(figure("Land Niedersachsen", "NBank")).toHaveText("100 %");
  // The view stays when the focus changes and on the way back.
  await choose("NORD/LB");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  await expect(figures).toHaveCount(21);
  expect((await figures.allInnerTexts()).sort()).toEqual(
    [
      "11,89 %",
      "11,89 %",
      "58,11 %",
      "8,88 %",
      "6,22 %",
      "1,78 %",
      "1,23 %",
      "14,43 %",
      "75,00 %",
      "75,00 %",
      "100 %",
      "11,20 %",
      "21,09 %",
      "20,36 %",
      "42,66 %",
      "58,00 %",
      "offen",
      "20,00 %",
      "7,35 %",
      "offen",
      "26,00 %",
    ].sort(),
  );
  // The owners together hold all of it.
  const owned = network.getByRole("button", { name: / → NORD\/LB · / });
  await expect(owned).toHaveCount(7);
  const sum = (await owned.allInnerTexts())
    .map((text) => parseFloat(text.replace(",", ".")))
    .reduce((a, b) => a + b);
  expect(sum).toBeCloseTo(100, 5);
  expect(await dashes(line("Land Niedersachsen", "NORD/LB"))).not.toBe("none");
  expect(await dashes(line("SVN", "NORD/LB"))).toBe("none");
  await page.getByRole("button", { name: /^Zurück/ }).click();
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  await calculation(page, share);
  await expect(panel).toContainText("Land Niedersachsen an NORD/LB");
  await expect(panel).toContainText("9,12 % + 48,99 % ≈ 58,11 %");
  await backToNet(page);
  await toggle.click();
  await expect(share).toHaveText("9,12 %");
});

test("Ein Sparkassenzweckverband tritt von beiden Seiten hinter Kommunen und Sparkassen zurück", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, figures } = parts(page);
  await choose("Landkreis Osnabrück");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    `Ohne Zweckverband Osnabrück. ${hint}`,
  );
  // Three Sparkassen, the SVN and the seven institutions it holds itself.
  await expect(figures).toHaveCount(11);
  for (const [bank, share] of [
    ["SVN", "5,72 %"],
    ["NORD/LB", "0,51 %"],
    ["Sparkasse Osnabrück", "50,00 %"],
    ["Kreissparkasse Bersenbrück", "100 %"],
    ["Kreissparkasse Melle", "100 %"],
  ])
    await expect(figure("Landkreis Osnabrück", bank)).toHaveText(share);
  await choose("Sparkasse Osnabrück");
  // Its two owners, the SVN and the seven institutions it holds.
  await expect(figures).toHaveCount(10);
  for (const owner of ["Stadt Osnabrück", "Landkreis Osnabrück"])
    await expect(figure(owner, "Sparkasse Osnabrück")).toHaveText("50,00 %");
  // All members are known, their shares are not.
  await choose("Sparkasse Göttingen");
  await expect(figures).toHaveCount(10);
  for (const owner of ["Stadt Göttingen", "Landkreis Göttingen"])
    await expect(figure(owner, "Sparkasse Göttingen")).toHaveText("offen");
  await expect(figure("Sparkasse Göttingen", "SVN")).toHaveText("3,54 %");
  await choose("Landkreis Göttingen");
  await expect(toggle).toHaveAccessibleDescription(
    /^Ohne Zweckverband .+ und 2 weitere\. Rechnerischer Anteil,/,
  );
});

test("Eine Stiftung als Mitträgerin steht am Ende der Kette", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, figures } = parts(page);
  await expect(page.locator(".legend")).toContainText("Stiftung");
  await choose("Weser-Elbe Sparkasse");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    `Ohne Zweckverband Weser-Elbe. ${hint}`,
  );
  await expect(figures).toHaveCount(10);
  await expect(figure("Weser-Elbe Sparkasse", "SVN")).toHaveText("1,81 %");
  for (const owner of ["Landkreis Cuxhaven", "Sparkassenstiftung Bremerhaven"])
    await expect(figure(owner, "Weser-Elbe Sparkasse")).toHaveText("50,00 %");
});

test("Hinter dem SVN stehen nur seine eigenen Beteiligungen, das Profil nennt alle", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, network, panel } = parts(page);
  await choose("Sparkasse Hannover");
  await show(page, "Vermögen");
  await expect(figure("Sparkasse Hannover", "NORD/LB")).toHaveText("1,48 %");
  // The faded background may show anybody, VöV Rück included, so the net itself
  // is compared as a whole: exactly these stand in it, and no line leads to VöV Rück.
  await expect
    .poll(async () =>
      (
        await network
          .locator(".planet:not(.fade)")
          .evaluateAll((nodes) =>
            nodes.map((n) => n.getAttribute("aria-label") ?? n.textContent),
          )
      ).sort(),
    )
    .toEqual(
      [
        "Sparkasse Hannover",
        "Region Hannover",
        "SVN",
        "NORD/LB",
        "Provinzial Leben Hannover",
        "Landesbrandkasse Oldenburg",
        "Ostfriesische Brandkasse",
        "LBS NordWest",
        "Öffentliche Sach Braunschweig",
        "Öffentliche Leben Braunschweig",
      ].sort(),
    );
  await expect(
    network.locator(".edge:not(.fade)").filter({
      has: page.locator("title", { hasText: "VöV Rück" }),
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(
    panel.getByRole("button", { name: "VöV Rück" }).first(),
  ).toBeVisible();
});

test("Um einen Versicherer bleiben Versicherer und Träger ohne Anteil stehen", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, figures, line, network, panel } = parts(page);
  await expect(page.locator(".legend")).toContainText("Versicherer");
  await choose("Brandkasse Hannover");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    `Ohne ALTE OLDENBURGER Beteiligung und eine weitere. ${hint}`,
  );
  // Fifteen with a share, and seven Landschaften whose share is open.
  await expect(figures).toHaveCount(22);
  // Through the Ostfriesische Brandkasse, which holds 0,26 % of Consal.
  await expect(figure("Brandkasse Hannover", "Consal")).toHaveText("0,07 %");
  await expect(
    figure("Brandkasse Hannover", "Provinzial Leben Hannover"),
  ).toHaveText("90,00 %");
  await expect(
    figure("Brandkasse Hannover", "Provinzial Kranken Hannover"),
  ).toHaveText("60,00 %");
  // Among them the seven Landschaften without a recorded share, the two
  // holdings of ÖSA Feuer in Sachsen-Anhalt and Consal.
  await expect(network.locator(".edge")).toHaveCount(22);
  const owner = line("Lüneburgische Landschaft", "Brandkasse Hannover");
  expect(await dashes(owner)).toBe("none");
  await figure("Lüneburgische Landschaft", "Brandkasse Hannover").click();
  await expect(panel).toContainText("Trägerschaft");
  await expect(panel).not.toContainText("Berechnete Beteiligung");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await choose("Öffentliche Leben Oldenburg");
  await expect(toggle).toHaveAccessibleDescription(
    `Ohne Landesbrandkasse Oldenburg. ${hint}`,
  );
  await expect(
    figure("Brandkasse Hannover", "Öffentliche Leben Oldenburg"),
  ).toHaveText("72,00 %");
});

test("Kein Name verdeckt die Stelle, an der eine Linie ohne Prozentzahl zu öffnen ist", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, network } = parts(page);
  const covered = () =>
    network.locator(".quote.unlabeled").evaluateAll((targets) =>
      targets.flatMap((target) => {
        const { x, y, width, height } = target.getBoundingClientRect();
        const top = document.elementFromPoint(x + width / 2, y + height / 2);
        return top?.closest(".planet") ? [target.getAttribute("title")] : [];
      }),
    );
  await choose("Brandkasse Hannover");
  await expect(network.locator(".quote.unlabeled")).toHaveCount(7);
  await expect.poll(covered).toEqual([]);
  await show(page, "Vermögen");
  await expect(network.locator(".edge")).toHaveCount(22);
  await expect.poll(covered).toEqual([]);
});

test("Ohne Glied zum Ausblenden kommen die mittelbaren Beteiligungen hinzu, niemand fehlt", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, figures, line, network } = parts(page);
  // Behind the Helaba stands the Frankfurter Bankgesellschaft Holding, so the
  // Land Schleswig-Holstein is the owner with nothing to hide.
  await choose("Land Schleswig-Holstein");
  await expect(figures).toHaveCount(2);
  await show(page, "Vermögen");
  await expect(page.locator(".holdings p")).toHaveText(hint);
  const direct = "Bürgschaftsbank Schleswig-Holstein";
  await expect(figure("Land Schleswig-Holstein", direct)).toHaveText("28,76 %");
  expect(await dashes(line("Land Schleswig-Holstein", direct))).toBe("none");
  const mbg = "MBG Schleswig-Holstein";
  await expect(figure("Land Schleswig-Holstein", mbg)).toHaveText("27,91 %");
  expect(await dashes(line("Land Schleswig-Holstein", mbg))).not.toBe("none");
  await choose("SVN");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  await expect(toggle).toHaveAccessibleDescription(hint);
  // Its 25 Sparkassen stand there themselves, beside twenty-two holdings. The net
  // is dense, so which figures find room depends on the picture.
  await expect(network.locator(".edge")).toHaveCount(48);
  await expect(
    line("Sparkasse Hannover", "SVN").locator("title"),
  ).toContainText("16,66 %");
  await expect(
    line("SVN", "Provinzial Leben Hannover").locator("title"),
  ).toContainText("10,00 %");
  await expect(line("SVN", "VöV Rück").locator("title")).toContainText(
    "0,43 %",
  );
});

test("Der Knopf fehlt, wo es nichts Mittelbares gibt", async ({ page }) => {
  await page.goto(url);
  const { choose, toggle, figure } = parts(page);
  await choose("BayernLB");
  await show(page, "Vermögen");
  for (const name of [
    "Kreissparkasse Kusel",
    "IB.SH",
    "Provinzial Leben Hannover",
    "Sparkasse Emden",
  ]) {
    await choose(name);
    await expect(toggle).toHaveCount(0);
  }
  // At the Helaba only a Treuhand differs, which counts at the Treugeber.
  await choose("Helaba");
  await expect(toggle).toHaveCount(1);
  await choose("Land Niedersachsen");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  await page.getByRole("button", { name: "Länderübersicht" }).click();
  await expect(toggle).toHaveCount(0);

  const historical = new URL(url);
  historical.searchParams.set("datenstand", "nordlb-2025-12-31");
  await page.goto(historical.href);
  await choose("NORD/LB");
  await expect(figure("Land Niedersachsen", "NORD/LB")).toHaveText("9,12 %");
  await expect(toggle).toHaveCount(0);
});

test("Beim Zurückschalten und Verlassen steht jede Institution wieder an ihrem Platz", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, network, node } = parts(page);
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
  await choose("Austria Beteiligung");
  await expect(node("Austria Beteiligung")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await zoom(page, "in");
  const before = await places();
  await show(page, "Vermögen");
  expect(await places()).not.toEqual(before);
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Ansicht: Unmittelbar");
  await expect.poll(places).toEqual(before);
  await show(page, "Vermögen");
  await wholeNet(page);
  await expect(network.locator("canvas")).toBeVisible();
  await expect.poll(picture).toEqual(overview);
});

test("In dichten Netzen bleiben alle Zahlen und Institutionen erreichbar", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figures, network } = parts(page);
  for (const [name, count] of [
    ["NORD/LB", 21],
    // Both reach the MBG Sachsen through LBBW, one figure more than before.
    ["Land Baden-Württemberg", 9],
    ["L-Bank", 9],
    ["Austria Beteiligung", 4],
    ["Landessparkasse zu Oldenburg", 16],
  ] as const) {
    await choose(name);
    await show(page, "Vermögen");
    await expect(figures).toHaveCount(count);
    // On a low screen part of the net lies below the window.
    await network.scrollIntoViewIfNeeded();
    for (const item of [
      ...(await figures.all()),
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

// Two tests, so that a slow machine stays within the time for one.
for (const names of [
  [
    "BayernLB",
    "NORD/LB",
    "Landkreis Osnabrück",
    "Austria Beteiligung",
    "Sparkasse Hildesheim Goslar Peine",
  ],
  ["Zweckverband LeerWittmund", "LBBW", "Helaba", "SVN", "Deutsche Rück"],
])
  test(`Namen überdecken keine Prozentwerte und bleiben mit ausgeblendeten Gliedern im Bild, ab ${names[0]}`, async ({
    page,
  }, info) => {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const { choose, toggle, node } = parts(page);
    for (const [width, height] of info.project.use.hasTouch
      ? [
          [393, 852],
          [393, 660],
          [360, 740],
        ]
      : [
          [1400, 900],
          [1000, 700],
        ]) {
      await page.setViewportSize({ width, height });
      for (const name of names) {
        await choose(name);
        const switchable = (await toggle.count()) > 0;
        const sights = ["Unmittelbar", "Einfluss", "Vermögen"] as const;
        for (const sight of switchable ? sights : sights.slice(0, 1)) {
          if (switchable) await show(page, sight);
          await expect(node(name)).toHaveAttribute("aria-pressed", "true");
          const covered = await page.evaluate((inside) => {
            const boxes = (selector: string) =>
              [...document.querySelectorAll(selector)]
                // Dense nets keep names without room hidden; they cover nothing.
                .filter((el) =>
                  el.checkVisibility({ visibilityProperty: true }),
                )
                .map((el) => ({
                  text: el.textContent,
                  box: el.getBoundingClientRect(),
                }));
            const meet = (a: DOMRect, b: DOMRect) =>
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
            const names = boxes(".planet:not(.fade) > span:not(.map-tooltip)");
            return [
              ...names.flatMap((name) =>
                boxes(".quote:not(.unlabeled)")
                  .filter((figure) => meet(name.box, figure.box))
                  .map((figure) => `${name.text} auf ${figure.text}`),
              ),
              ...names
                .filter(
                  ({ box }) =>
                    inside && (box.left < -0.5 || box.right > innerWidth + 0.5),
                )
                .map((name) => `${name.text} ragt hinaus`),
            ];
          }, sight !== "Unmittelbar");
          expect(covered, `${name} ${width}×${height} ${sight}`).toEqual([]);
        }
      }
    }
  });

test("Auf dem Handy ist der Knopf ein Zeichen, der Hinweis steht unter dem Netz", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle } = parts(page);
  for (const width of [393, 360]) {
    await page.setViewportSize({ width, height: 852 });
    // The longest note.
    await choose("Deutsche Rück");
    // However many lines the note has, each stands on one line of its own in
    // the room below the net, inside the window.
    for (const sight of ["Einfluss", "Vermögen"] as const) {
      await show(page, sight);
      const lines = await page
        .locator(".holdings p span")
        .evaluateAll((spans) =>
          spans.map((span) => {
            const { top, bottom, left, right } = span.getBoundingClientRect();
            const text = document.createRange();
            text.selectNodeContents(span);
            return {
              note: span.textContent,
              rows: new Set(
                [...text.getClientRects()].map((r) => Math.round(r.top)),
              ).size,
              top,
              bottom,
              left,
              right,
            };
          }),
        );
      expect(lines, sight).toHaveLength(2);
      const net = (await page
        .getByRole("region", { name: "Beteiligungsnetz" })
        .boundingBox())!;
      let above = net.y + net.height;
      for (const { note, rows, top, bottom, left, right } of lines) {
        expect(rows, `${note} ${width}`).toBe(1);
        expect(bottom - top, `${note} ${width}`).toBeLessThan(13);
        expect(top, `${note} ${width}`).toBeGreaterThanOrEqual(above);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThanOrEqual(width);
        above = bottom;
      }
      expect(above).toBeLessThanOrEqual(852);
    }
    const button = (await toggle.boundingBox())!;
    const note = (await page
      .getByText("Ohne Norddt. Ges. für Vermögensanlagen und eine weitere.")
      .boundingBox())!;
    const network = (await page
      .getByRole("region", { name: "Beteiligungsnetz" })
      .boundingBox())!;
    // A round sign, so the title says what it shows.
    expect([button.width, button.height]).toEqual([40, 40]);
    expect(button.x + button.width).toBeLessThanOrEqual(width);
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toContainText("Vermögen");
    // The note stands on one line below the net and inside the window.
    expect(note.height).toBeLessThan(20);
    expect(note.x + note.width).toBeLessThanOrEqual(width);
    expect(note.y).toBeGreaterThanOrEqual(network.y + network.height);
    expect(note.y + note.height).toBeLessThanOrEqual(852);
    // Switching back must not move the net.
    await toggle.click();
    await expect(toggle).toHaveAccessibleName("Ansicht: Unmittelbar");
    const { y } = (await page
      .getByRole("region", { name: "Beteiligungsnetz" })
      .boundingBox())!;
    expect(y).toBe(network.y);
  }
});

test("Entfernte Beteiligungen rücken fließend heran", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  const { choose, toggle, network } = parts(page);
  await choose("SV Saar");
  await expect(toggle).toBeEnabled();
  // Influence changes nothing here, the next step does.
  await show(page, "Einfluss");
  // It is no neighbor yet, so it starts out of sight.
  const company = network.getByRole("button", {
    name: "SRV Komplementär-GmbH",
    exact: true,
    includeHidden: true,
  });
  await expect(company).not.toBeVisible();
  await expect(company).toBeAttached();
  // Without a graphics card a frame can take longer than the whole movement.
  // So stretch it, once it is certain that the app itself asks for it.
  await expect(company).toHaveCSS("transition-property", /left, top/);
  await page.addStyleTag({
    content: ".moving button { transition-duration: 2s !important }",
  });
  const samples = await company.evaluate(async (el) => {
    const at = () => el.getBoundingClientRect().x;
    const frame = () => new Promise(requestAnimationFrame);
    // Let the preceding change of focus come to rest first.
    const rest = async () => {
      const seen = [at()];
      while (seen.length < 10 || seen.slice(-10).some((x) => x !== seen.at(-1)))
        (await frame(), seen.push(at()));
      return seen;
    };
    await rest();
    const start = at();
    document.querySelector<HTMLElement>(".holdings button")!.click();
    while (at() === start) await frame();
    return [start, ...(await rest())];
  });
  const [from, to] = [samples[0], samples.at(-1)!];
  expect(
    samples.some(
      (x) => Math.min(from, to) + 5 < x && x < Math.max(from, to) - 5,
    ),
  ).toBe(true);
  await expect(company).toBeVisible();
  await expect(company).toBeInViewport();
});

test("Offene Summen nennen den belegten Teil, nicht belegte Beteiligungen sind gepunktet", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, line, panel } = parts(page);
  await choose("Land Baden-Württemberg");
  await show(page, "Vermögen");
  const share = figure("Land Baden-Württemberg", "LBBW");
  await expect(share).toHaveText("mindestens26,88 %");
  await calculation(page, share);
  await expect(panel.locator(".open-step")).toContainText("Offene Stelle");
  await backToNet(page);
  await choose("SRV Beteiligungs-GmbH");
  await expect(figure("Land Saarland", "SRV Beteiligungs-GmbH")).toHaveText(
    "offen",
  );
  await expect(line("Land Saarland", "SRV Beteiligungs-GmbH")).toHaveClass(
    /unproven/,
  );
  const key = page.getByText("Gepunktet: nicht belegt");
  if (phone(page)) {
    await page.getByRole("button", { name: "Hilfe" }).click();
    await expect(panel).toContainText("Gepunktete Beteiligungen sind");
  } else await expect(key).toBeVisible();
});

test("Ein nur teilweise erfasster Halter steht selbst da, der Rechenweg nennt den Teil dahinter", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, figures, panel } = parts(page);
  await choose("Austria Beteiligung");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    `Ohne LBBW und L-Bank. ${hint}`,
  );
  await expect(figures).toHaveCount(4);
  await expect(figure("SVBW", "Austria Beteiligung")).toHaveText(
    "27,02 %inkl. zugerechneter",
  );
  await expect(
    figure("Landesbeteiligungen BW", "Austria Beteiligung"),
  ).toHaveText("10,36 %");
  const country = figure("Land Baden-Württemberg", "Austria Beteiligung");
  await expect(country).toHaveText("mindestens49,99 %");
  await expect(country).toHaveAccessibleName(
    /ohne den Teil über Landesbeteiligungen BW$/,
  );
  await calculation(page, country);
  await expect(
    panel
      .getByRole("listitem")
      .filter({
        hasText:
          "Im Netz um Austria Beteiligung gehört dieser Teil zum Anteil von Landesbeteiligungen BW.",
      })
      .first(),
  ).toContainText("Mittelbar über");
});

test("Treuhand steht im Netz, im Profil und neben dem eigenen Kapital in der Rechnung", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, line, panel } = parts(page);
  await choose("Helaba");
  await expect(figure("FIDES Beta", "Helaba")).toHaveText("4,11 %");
  await choose("FIDES Beta");
  await expect(
    line("Sicherungsreserve der Landesbanken", "FIDES Beta"),
  ).toHaveCount(1);
  // Über die Helaba ist der DSGV e.V. mittelbar an der GLB beteiligt.
  await expect(toggle).toHaveCount(1);
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Treuhand");
  await expect(panel).toContainText("DSGV e.V.");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await choose("FIDES Beta");
  await show(page, "Vermögen");
  await calculation(page, figure("FIDES Beta", "Helaba"));
  await expect(panel).toContainText("31.778.700,69 €");
});

test("Der Knopf und die Zahlen lassen sich mit der Tastatur bedienen", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, panel } = parts(page);
  await choose("Freistaat Bayern");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAccessibleName("Ansicht: Einfluss");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  await expect(toggle).toBeFocused();
  const share = figure("Freistaat Bayern", "BayernLB");
  await share.focus();
  await page.keyboard.press("Enter");
  // The way takes the place of the net and leads on to the calculation.
  const onward = page.getByRole("button", { name: "Rechenweg" });
  await expect(onward).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel).toContainText("Berechnete Beteiligung");
  await page.keyboard.press("Escape");
  await expect(onward).toBeFocused();
  await page.getByRole("button", { name: "Zurück", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(share).toBeFocused();
});

test("Anteile am Zweckverband stehen an der Linie, im Profil und zählen bis zur Sparkasse", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure, line, panel } = parts(page);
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
  await show(page, "Vermögen");
  const share = figure(district, bank);
  await expect(share).toHaveText("60,00 %");
  expect(await dashes(line(district, bank))).not.toBe("none");
  await expect(figure(district, zv)).toHaveCount(0);
  await calculation(page, share);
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
  await backToNet(page);

  await choose(bank);
  await expect(figure(zv, bank)).toHaveCount(0);
  await expect(figure(city, bank)).toHaveText("40,00 %");
});

test("Ausgefilterte Beziehungsarten zählen für mittelbare Beteiligungen nicht mit", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure } = parts(page);
  await choose("Landkreis Lüneburg");
  await show(page, "Vermögen");
  const share = figure("Landkreis Lüneburg", "Sparkasse Lüneburg");
  await expect(share).toBeVisible();
  await toggleFilters(page);
  const kind = (name: string) =>
    page.getByRole("checkbox", { name, exact: true });
  await kind("Kapitalbeteiligung").uncheck();
  await expect(share).toBeVisible();
  // Without the way to the Sparkasse nobody stands between any more.
  await kind("Trägerschaft").uncheck();
  await expect(share).toHaveCount(0);
  await expect(toggle).toHaveCount(0);
  await kind("Trägerschaft").check();
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  await expect(share).toHaveText("60,00 %");
});

test("Als Bruch festgelegte Anteile stehen im Profil und im Rechenweg im Wortlaut", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, figure, toggle, panel } = parts(page);
  const [city, zv] = ["Landkreis Wittmund", "Zweckverband LeerWittmund"];
  await choose(zv);
  await expect(figure(city, zv)).toHaveText("33,33 %");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel.getByRole("row", { name: city })).toContainText(
    "6/18 (33,33 %)",
  );
  await panel.getByRole("button", { name: "Schließen" }).click();
  await choose(city);
  await show(page, "Vermögen");
  await calculation(page, figure(city, "Sparkasse LeerWittmund"));
  const path = panel.getByRole("listitem", { name: /^Mittelbar/ });
  await expect(path).toContainText("6/18 (33,33 %)");
  await expect(path).toContainText("6/18 × 100 % ≈ 33,33 %");
});
