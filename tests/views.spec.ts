import {
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import { named, onLine } from "./map.ts";
import { holdingsNativeUrl } from "./holdings-native.ts";
import { proveHoldingsCloud } from "./holdings-cloud-proof.ts";
import { proveQuoteRoom, tapPaintedHolding } from "./holdings-quote-proof.ts";
import type {} from "./holdings-native-entry.ts";
import type {} from "./all-nets.tsx";
import { build } from "esbuild";
import { calculatedLines } from "../src/surroundings.ts";
import { sightNets } from "../src/holdings.tsx";
import { snapshotOf } from "./example.ts";
import { atlas } from "../src/model.ts";
import { calculatedLineCount, institutionId } from "./stock.ts";
import { renderAtlas } from "./render.ts";
import { pathToFileURL } from "node:url";
import {
  approachLine,
  approachLineAtEitherEnd,
  back,
  onWay,
  phone,
  settled,
  show,
  sightButton,
  title,
  wayResult,
  zoom,
} from "./controls.ts";

// „Einfluss“ und „Vermögen“ in der Oberfläche (#94). Die Regeln prüft views.test.ts.

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const test = base.extend<{ observeHoldings: boolean | "narrow" }>({
  observeHoldings: [false, { option: true }],
});
const observesHoldings = (page: Page, option: boolean | "narrow") =>
  !process.env.ATLAS_URL &&
  (option === true || (option === "narrow" && phone(page)));
const oldenburg = "Öffentliche Leben Oldenburg";
const helabaOwnPart =
  "Helaba hält über Frankfurter Sparkasse und SGVHT 7,77 % an sich selbst";

async function open(page: Page, name: string) {
  await page.getByRole("searchbox").fill(name);
  await page.getByRole("searchbox").press("Enter");
  await settled(page);
}
const net = (page: Page) =>
  page.getByRole("region", { name: "Beteiligungsnetz" });
const figure = (page: Page, from: string) =>
  net(page).getByRole("button", { name: `${from} → ${oldenburg} · ` });
const link = (page: Page, from: string, to: string) =>
  net(page).getByRole("button", { name: `${from} → ${to} · ` });
const way = (page: Page) =>
  page.getByRole("region", { name: `Weg von Brandkasse Hannover zu ` });

async function openAssetsHolding(
  page: Page,
  from: string,
  to: string,
  amount: RegExp,
) {
  const search = page.getByRole("searchbox");
  await search.fill(to);
  await search.press("Enter");
  await show(page, "Vermögen");
  const stake = link(page, from, to);
  if (process.env.ATLAS_URL || (await stake.isVisible())) {
    await expect(stake).toHaveAccessibleName(amount);
    await stake.click();
  } else {
    const source = institutionId(atlas, from);
    const target = institutionId(atlas, to);
    const lineId = `total ${source} ${target}`;
    const opening = await page.evaluate(
      (id) => window.holdingsObserved(id),
      lineId,
    );
    expect(opening.focus).toBe(target);
    const line = opening.lines.find(
      (row) => row.source === source && row.target === target,
    );
    expect(line?.name).toMatch(amount);
    const witness = opening.evidence.lines.find((row) => row.id === lineId);
    await test.info().attach("Gezeichnete Vermögenslinie", {
      body: JSON.stringify({ line, witness }),
      contentType: "application/json",
    });
    await tapPaintedHolding(page, opening, lineId);
  }
  await expect(
    page.getByRole("region", { name: `Weg von ${from} zu ${to}`, exact: true }),
  ).toBeVisible();
}

/** The institutions of the way as they stand on the map: top down or rightwards. */
const names = async (page: Page) => {
  await settled(page);
  const along = phone(page) ? ("top" as const) : ("left" as const);
  return onWay(page).evaluateAll(
    (all, along) =>
      all
        .map((el) => ({
          name: el.getAttribute("aria-label"),
          at: el.getBoundingClientRect()[along],
        }))
        .sort((a, b) => a.at - b.at)
        .map(({ name }) => name),
    along,
  );
};

test.beforeEach(async ({ page, observeHoldings }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    observesHoldings(page, observeHoldings) ? await holdingsNativeUrl() : url,
  );
});

test.describe(() => {
  test.use({ observeHoldings: "narrow" });

  test("Ein Knopf schaltet der Reihe nach durch und nennt die Ansicht", async ({
    page,
    observeHoldings,
  }) => {
    const observed = observesHoldings(page, observeHoldings);
    await open(page, oldenburg);
    const button = sightButton(page);
    for (const [sight, shares] of [
      [
        "Einfluss",
        { "Brandkasse Hannover": "90,00 %", "Land Niedersachsen": "10,00 %" },
      ],
      [
        "Vermögen",
        {
          "Brandkasse Hannover": "72,00 %",
          "Land Niedersachsen": "19,00 %",
          SVN: "3,07 % Halter nicht bekannt",
        },
      ],
    ] as const) {
      await button.click();
      if (observed) await settled(page);
      await expect(button).toHaveAccessibleName(`Ansicht: ${sight}`);
      for (const [from, share] of Object.entries(shares)) {
        const quote = figure(page, from);
        if (
          !observed ||
          !share.endsWith("Halter nicht bekannt") ||
          (await quote.textContent())
        ) {
          await expect(quote).toHaveText(share);
          continue;
        }
        await expect(quote).toHaveAccessibleName(
          /Gesamtanteil 3,07 % · Halter nicht bekannt, nur mittelbar/,
        );
        const opening = await page.evaluate(() => window.holdingsObserved());
        const source = institutionId(atlas, from);
        const target = institutionId(atlas, oldenburg);
        expect(opening.focus).toBe(target);
        const line = opening.lines.find(
          (l) => l.source === source && l.target === target,
        );
        expect(line?.label).toBe(share);
        const near = await proveQuoteRoom(page, opening, line!, {
          expected: share,
        });
        await tapPaintedHolding(page, near, line!.id);
        const way = page.getByRole("region", {
          name: `Weg von ${from} zu ${oldenburg}`,
          exact: true,
        });
        await expect(way).toContainText("3,07 %");
        await expect(way).toContainText("Halter nicht bekannt");
        await page.getByRole("button", { name: "Rechenweg" }).click();
        const panel = page.getByRole("dialog");
        await expect(panel).toContainText(
          "3,07 % am Ziel werden für unbekannte Halter beim Verband SVN belassen.",
        );
        await expect(panel).toContainText(
          "34,16 % der Verbandsanteile entfallen auf unbekannte Halter.",
        );
        await panel.getByRole("button", { name: "Schließen" }).click();
        await page.getByRole("button", { name: "Zurück", exact: true }).click();
      }
      await expect(button).toHaveText(sight);
    }
    await button.click();
    await expect(button).toHaveAccessibleName("Ansicht: Unmittelbar");
  });
});

/** Both input devices activate the actual position on the map. */
async function tap(page: Page, target: Locator) {
  if (phone(page)) await target.tap();
  else await target.click();
}

test("Linie und Wert öffnen den Weg, eine Institution wechselt den Fokus", async ({
  page,
}) => {
  await open(page, oldenburg);
  await show(page, "Einfluss");
  const brandkasse = "Brandkasse Hannover";
  const institution = net(page).getByRole("button", {
    name: brandkasse,
    exact: true,
  });
  await institution.press("Enter");
  await expect(title(page)).toHaveText(brandkasse);
  await expect(wayResult(page)).toHaveCount(0);
  await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Einfluss");
  await back(page).click();
  await expect(title(page)).toHaveText(oldenburg);
  await settled(page);

  await tap(page, figure(page, brandkasse));
  await expect(way(page)).toBeVisible();
  expect(await names(page)).toEqual([
    brandkasse,
    "Landesbrandkasse Oldenburg",
    oldenburg,
  ]);
  await back(page).click();
  await expect(way(page)).toHaveCount(0);
  await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Einfluss");
  const { x, y } = await onLine(page, brandkasse, oldenburg, 0.7);
  if (phone(page)) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await expect(way(page)).toBeVisible();
});

test("Der Rechenweg nennt bei Einfluss die Mehrheit, bei Vermögen den Hinweis", async ({
  page,
}) => {
  const panel = page.getByRole("dialog");
  for (const [sight, sentences] of [
    [
      "Einfluss",
      [
        "Wer mehr als 50 % an einer Gesellschaft hat",
        "deren Anteile zählen voll",
      ],
    ],
    ["Vermögen", ["kein Anspruch auf Auszahlung", "72,00 %"]],
  ] as const) {
    const quote = await approachLineAtEitherEnd(
      page,
      sight,
      "Brandkasse Hannover",
      oldenburg,
      oldenburg,
      true,
    );
    await expect(quote).toHaveText(
      sight === "Einfluss" ? "90,00 %" : "72,00 %",
    );
    await quote.click();
    await page.getByRole("button", { name: "Rechenweg" }).click();
    for (const sentence of sentences)
      await expect(panel).toContainText(sentence);
    if (sight === "Vermögen")
      await expect(
        panel.getByRole("heading", { name: "Berechnete Beteiligung" }),
      ).toBeVisible();
    await panel.getByRole("button", { name: "Schließen" }).click();
    await page.getByRole("button", { name: "Zurück", exact: true }).click();
  }
});

test("Eine berechnete Verbindung im Blatt zeigt erst Quote und Rechengrundlage", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, oldenburg);
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  for (const [sight, quote, calculation] of [
    ["Einfluss", "90,00 %", "deren Anteile zählen voll"],
    ["Vermögen", "72,00 %", "kein Anspruch auf Auszahlung"],
  ] as const) {
    await show(page, sight);
    const relation = sheet.getByRole("button", {
      name: /^Beziehung zu Brandkasse Hannover/,
    });
    if (!(await relation.count())) {
      await sheet
        .getByRole("button", { name: "Alle Eigentümer als Liste" })
        .click();
    }
    await relation.click();
    await expect(
      panel.getByRole("region", { name: "Verbindung" }),
    ).toContainText(quote);
    await expect(
      panel.getByRole("heading", { name: "Quelle zum Rechenweg" }),
    ).toBeVisible();
    await expect(panel.getByRole("link").first()).toHaveAttribute(
      "href",
      /^https:/,
    );
    await expect(panel).not.toContainText(calculation);
    await panel.getByRole("button", { name: "Rechenweg" }).click();
    await expect(panel).toContainText(calculation);
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
});

test.describe(() => {
  test.use({ observeHoldings: true });
  test.beforeAll(async () => {
    if (!process.env.ATLAS_URL) await holdingsNativeUrl();
  });

  test("Der Vermögensrechenweg VBG zu Consal trennt Netzanteil und Gruppenmeldung", async ({
    page,
  }, info) => {
    await openAssetsHolding(page, "VBG", "Consal", /mindestens 0,06 %/);
    await expect(wayResult(page)).toContainText("mindestens 0,06 %");
    await page.getByRole("button", { name: "Rechenweg" }).click();

    const panel = page.getByRole("dialog");
    await expect(panel).toBeVisible();
    await info.attach("Rechenblatt VBG zu Consal", {
      body: await panel.innerText(),
      contentType: "text/plain",
    });
    await expect(
      panel.getByText("Im Vermögensnetz mindestens 0,06 %."),
    ).toBeVisible();
    await expect(
      panel.getByRole("heading", {
        name: "Beteiligungsweg mit gemeldeten Quoten",
      }),
    ).toBeVisible();
    await expect(panel).toContainText(
      /Im Vermögensnetz mindestens 0,06 %\.[\s\S]*Beteiligungsweg mit gemeldeten Quoten/,
    );
    await expect(panel.getByRole("region", { name: "Ergebnis" })).toContainText(
      "59,92 %",
    );
    await expect(panel).toContainText(
      "mögliche Überschneidung: Versicherungskammer Bayern → Consal",
    );
    const report = panel.getByRole("button", {
      name: "Beziehung Versicherungskammer Bayern zu Consal",
    });
    await expect(report).toContainText("71,40 %");
    await report.click();
    await panel.getByRole("button", { name: "Besonderheiten" }).click();
    await expect(panel).toContainText("Veröffentlichte 71,40 %");
    await panel
      .getByText("Nachweise zum Umfang der Quote", { exact: true })
      .click();
    await expect(
      panel.getByText(
        "Der Wert berücksichtigt die von allen abhängigen Unternehmen gehaltenen Anteile vollständig",
      ),
    ).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "Geschäftsbericht 2025" }),
    ).toHaveAttribute("href", /VKB_GB25_VKB_AoeR\.pdf#page=56$/);
  });

  test("Der Vermögensrechenweg an der NORD/LB trennt den SVN-Halterrest von seiner Rechtsquote", async ({
    page,
  }) => {
    await openAssetsHolding(
      page,
      "SVN",
      "NORD/LB",
      /3,03 %.*Halter nicht bekannt/,
    );
    await page.getByRole("button", { name: "Rechenweg" }).click();

    const panel = page.getByRole("dialog");
    await expect(panel).toContainText(
      "3,03 % am Ziel werden für unbekannte Halter beim Verband SVN belassen.",
    );
    await expect(panel).toContainText(
      "34,16 % der Verbandsanteile entfallen auf unbekannte Halter.",
    );
    await expect(
      panel.getByRole("heading", {
        name: "Gesondert: rechtlicher Beteiligungsweg",
      }),
    ).toBeVisible();
    await expect(panel.getByRole("region", { name: "Ergebnis" })).toContainText(
      "8,88 %",
    );
  });
});

test.describe(() => {
  test.use({ observeHoldings: true });

  test("Die Vermögensnotiz der Sparkasse Südholstein zählt nur ausgelassene Institutionen", async ({
    page,
    observeHoldings,
  }) => {
    const name = "Sparkasse Südholstein";
    await open(page, name);
    await show(page, "Vermögen");
    const stake = link(page, name, "SGVSH");
    if (observesHoldings(page, observeHoldings)) {
      const id = "total sparkasse-suedholstein sgvsh";
      const opening = await page.evaluate(
        (id) => window.holdingsObserved(id),
        id,
      );
      expect(opening.focus).toBe("sparkasse-suedholstein");
      const line = opening.evidence.lines.find((line) => line.id === id);
      expect(line).toMatchObject({ painted: true });
    } else await expect(stake).toBeVisible();
    const notes = page.locator(".holdings");
    await expect(notes).toContainText(
      "Ohne Zweckverband Sparkasse Südholstein und 19 weitere.",
    );
    await expect(notes).not.toContainText("Ohne SGVSH");
  });
});

test.describe(() => {
  // An iPhone with the bars of its browser.
  test.use({ viewport: { width: 393, height: 659 }, observeHoldings: true });
  test.beforeAll(async () => {
    if (!process.env.ATLAS_URL) await holdingsNativeUrl();
  });

  test("Auf einem niedrigen Handy öffnen sich die berechneten Ansichten und bleiben beim Vergrößern ausgewählt", async ({
    page,
    observeHoldings,
  }) => {
    const observed = observesHoldings(page, observeHoldings);
    const id = institutionId(atlas, "NORD/LB");
    await open(page, "NORD/LB");
    const openings = [];
    let cloud = false;
    const lines = net(page).locator(".quote:not(.beyond)");
    const figures = lines
      .locator("visible=true")
      .and(page.locator(".quote:not(.unlabeled)"));
    for (const sight of ["Einfluss", "Vermögen"] as const) {
      await show(page, sight);
      const opening = observed
        ? await page.evaluate(() => window.holdingsObserved())
        : undefined;
      const expected = calculatedLineCount(atlas, id, sight);
      const labels = await lines.evaluateAll((all) =>
        all.map((line) => line.getAttribute("aria-label")),
      );
      for (const label of labels)
        expect(label, sight).toMatch(/( %|offen|Trägerschaft)/);
      const stateShare = figures.and(
        link(page, "Land Niedersachsen", "NORD/LB"),
      );
      await expect(stateShare).toBeInViewport({ ratio: 1 });
      await expect(stateShare).toHaveText("58,11 %");
      if (opening)
        expect(
          opening.evidence.lines.find((line) => line.id === `total ni ${id}`),
        ).toMatchObject({ painted: true, quote: "58,11 %" });
      if (sight === "Einfluss")
        await expect(link(page, "SVN", "NORD/LB")).toHaveText("8,88 %");
      if (opening?.cloud) {
        const wanted = calculatedLines(
          sightNets(id)![sight === "Einfluss" ? "influence" : "assets"].net,
        );
        expect(wanted).toHaveLength(expected);
        expect(
          opening.evidence.lines
            .filter((line) => line.painted)
            .map(({ id }) => id)
            .sort(),
        ).toEqual(wanted.map(({ id }) => id).sort());
        cloud = true;
      } else await expect(lines, sight).toHaveCount(expected);
      if (opening)
        openings.push({
          view:
            sight === "Einfluss" ? ("influence" as const) : ("assets" as const),
          opening,
        });
    }
    if (!cloud) expect(await named(page)).toBeLessThan(1);
    for (let i = 0; i < 3; i++) await zoom(page, "in");
    if (cloud) {
      await settled(page);
      const near = await page.evaluate(() => window.holdingsPaintedPose());
      expect(near?.focus).toBe(id);
      expect(near!.camera.k).toBeGreaterThan(openings.at(-1)!.opening.camera.k);
      return;
    }
    const legacy = await named(page);
    if (!Number.isNaN(legacy) || !observed) {
      expect(legacy).toBe(1);
      return;
    }
    // An empty interior after zooming is NaN, not a proof of absent names.
    // Keep the original three actual zooms and inspect the same opening, then
    // prove every identity, full name, symbol, exact quote and individual hit
    // over bounded physical pans/zooms. Missing opening detail still needs a
    // concrete geometric shortage; a genuine missing mark or line stays red.
    test.setTimeout(60_000);
    const afterZoom = await page.evaluate(() => window.holdingsObserved());
    expect(afterZoom.camera.k).toBeGreaterThan(
      openings.at(-1)!.opening.camera.k,
    );
    const { outputFiles } = await build({
      entryPoints: ["tests/all-nets.tsx", "src/style.css"],
      bundle: true,
      write: false,
      outdir: "unused",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
    });
    const audit = await page.context().newPage();
    try {
      await audit.setContent("<!doctype html><div id=root></div>");
      for (const { path, text } of outputFiles)
        await (path.endsWith(".css")
          ? audit.addStyleTag({ content: text })
          : audit.addScriptTag({ content: text }));
      for (const { opening, view } of openings) {
        expect(opening.focus).toBe(id);
        const wanted = calculatedLines(sightNets(id)![view].net);
        const expected = {
          lineIds: wanted.map((l) => l.id).sort(),
          memberIds: [
            ...new Set([id, ...wanted.flatMap((l) => [l.source, l.target])]),
          ].sort(),
        };
        const got = await audit.evaluate(
          async ({ id, view, expected, size }) =>
            (await window.openMap(size)).netReachability(
              id,
              view,
              expected,
              true,
            ),
          {
            id,
            view,
            expected,
            size: {
              width: opening.screen.width,
              height: opening.screen.height,
            },
          },
        );
        await test
          .info()
          .attach(
            "legacy interior ratio and exact low-phone net audit " + view,
            {
              body: JSON.stringify({
                legacy: String(legacy),
                afterZoom,
                opening,
                got,
              }),
              contentType: "application/json",
            },
          );
        const { pose: _actualPose, ...actual } = opening.evidence;
        const { pose: _auditPose, ...audited } = got.observations[0];
        // The independent picture must match the marks/controls of the actual
        // app, not an easier viewport or a different arrangement.
        const byId = <T extends { id: string }>(items: T[]) =>
          [...items].sort((a, b) => a.id.localeCompare(b.id));
        expect(byId(audited.members)).toEqual(byId(actual.members));
        expect(byId(audited.lines)).toEqual(byId(actual.lines));
        expect(got.openingErrors).toEqual([]);
        expect(got.opening).toEqual([]);
        expect(got.pendingMembers).toEqual([]);
        expect(got.pendingLines).toEqual([]);
      }
    } finally {
      await audit.close();
    }
  });

  test("Auf einem niedrigen Handy bleiben alle Anteile und Namen im dichten Vermögensnetz der NORD/LB erreichbar", async ({
    page,
    observeHoldings,
  }) => {
    test.skip(
      !observesHoldings(page, observeHoldings),
      "Needs local paint evidence",
    );
    test.setTimeout(60_000);
    const id = institutionId(atlas, "NORD/LB");
    await open(page, "NORD/LB");
    await show(page, "Vermögen");
    const opening = await page.evaluate(() => window.holdingsObserved());
    if (!opening.cloud) {
      await expect(net(page).locator(".quote:not(.beyond)")).toHaveCount(
        calculatedLineCount(atlas, id, "Vermögen"),
      );
      return;
    }
    const nearDetails = await proveHoldingsCloud(
      page,
      id,
      {
        count: await net(page).locator(".quote:not(.beyond)").count(),
        expected: calculatedLineCount(atlas, id, "Vermögen"),
      },
      { viaDirect: true },
    );
    expect(nearDetails.get("total ni nordlb")?.quote).toBe("58,11 %");
    expect(nearDetails.get("total svn nordlb")?.quote).toBe(
      "3,03 % Halter nicht bekannt",
    );
  });
});

test("Der Rechenweg sagt, für wen ein Treuhänder hält und wo der Anteil zählt", async ({
  page,
}) => {
  const panel = page.getByRole("dialog");
  for (const [trustee, bank, sentence] of [
    [
      "FIDES Beta",
      "Helaba",
      "FIDES Beta hält für Sicherungsreserve der Landesbanken. Der Anteil zählt beim Treugeber.",
    ],
    [
      "FIDES Delta",
      "NORD/LB",
      "FIDES Delta hält für Sicherungsreserve der Landesbanken. Der Anteil zählt beim Treugeber.",
    ],
    [
      "FIDES Alpha",
      "Helaba",
      "FIDES Alpha hält für Sparkassenstützungsfonds. Der Anteil zählt beim Treugeber.",
    ],
  ]) {
    await open(page, trustee);
    await show(page, "Einfluss");
    await link(page, trustee, bank).click();
    await page.getByRole("button", { name: "Rechenweg" }).click();
    await expect(panel.locator(".sentences")).toContainText(sentence);
    await expect(panel.getByText("Treuhand: ")).toHaveCount(1);
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
});

test("Ein langer Kurzname bricht am Handy um und läuft nicht unter den Knopf", async ({
  page,
}) => {
  for (const width of [393, 360]) {
    await page.setViewportSize({ width, height: 663 });
    for (const name of [
      "Sparkassenstützungsfonds",
      "Sicherungsreserve der Landesbanken",
      "Sparkassenbeteiligung Sachsen",
      "VÖB-ImmobilienAnalyse",
    ]) {
      await open(page, name);
      const heading = page.getByRole("heading", { level: 1 });
      await expect(heading).toHaveText(name);
      const [text, actions] = await heading.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [
          range.getBoundingClientRect().right,
          document.querySelector(".preview .actions")!.getBoundingClientRect()
            .left,
        ];
      });
      expect(text, `${name} ${width}`).toBeLessThanOrEqual(actions);
      // Breaks between the parts of the word, whatever the browser knows.
      if (name === "Sparkassenstützungsfonds")
        expect(await heading.evaluate((el) => el.textContent)).toBe(
          "Sparkassen\u00adstützungs\u00adfonds",
        );
    }
  }
});

test("Die Treuhand steht nicht am Wert, aber im Namen der Linie, im Weg und im Rechenweg", async ({
  page,
}) => {
  const panel = page.getByRole("dialog");
  const fund = "Sparkassenstützungsfonds";
  await open(page, fund);
  for (const sight of ["Einfluss", "Vermögen"] as const) {
    await show(page, sight);
    const share = link(page, fund, "NORD/LB");
    // So much stands behind the Helaba that a small phone first shows the
    // wealth view without names and figures.
    await expect(share).toBeAttached();
    for (let i = 0; i < 3 && !(await share.textContent()); i++)
      await zoom(page, "in");
    await expect(share).toHaveText("11,89 %");
    await expect(share).toHaveAccessibleName(/, über FIDES Gamma$/);
    const hint = page.locator(".holdings p");
    await expect(hint).not.toContainText("Treuhänder");
    // On one line.
    const height = (await hint.boundingBox())!.height;
    expect(height).toBeLessThan(phone(page) ? 25 : 34);
    await share.click();
    expect(await names(page)).toEqual([fund, "FIDES Gamma", "NORD/LB"]);
    // The trust is a line of its own without a figure.
    const trust = net(page).getByRole("button", {
      name: `${fund} → FIDES Gamma · Treuhand`,
    });
    await expect(trust).toHaveText("");
    await page.getByRole("button", { name: "Rechenweg" }).click();
    await expect(panel).toContainText(
      `Der Anteil zählt beim Treugeber ${fund}, über FIDES Gamma. Hinter ${fund} stehen mehrere Fonds gemeinsam, nach den Belegen hat keiner allein die Mehrheit.`,
    );
    await panel.getByRole("button", { name: "Schließen" }).click();
    await page.getByRole("button", { name: "Zurück", exact: true }).click();
  }
});

test("Zählt die Linie bei Vermögen nur einen Teil, nennt der Weg den Grund", async ({
  page,
}) => {
  await open(page, "LBBW");
  await show(page, "Vermögen");
  await link(page, "Land Baden-Württemberg", "LBBW").click();
  await expect(wayResult(page)).toContainText(
    "Die Zahl im Netz gilt ohne den Teil über Landesbeteiligungen BW, der dort eigens steht.",
  );
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(link(page, "SVBW", "LBBW")).toHaveCount(0);
  await page.getByRole("button", { name: "Besondere Quoten" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Rechtliche Gesamtquote mit zugerechneten Anteilen: 40,53 %. Eigenes wirtschaftliches Eigentum: offen.",
  );
});

test.describe(() => {
  test.use({ observeHoldings: "narrow" });

  test("Bei einem Kreis nennen Weg und Rechenweg den Eigenanteil", async ({
    page,
    observeHoldings,
  }) => {
    const observed = observesHoldings(page, observeHoldings);
    const panel = page.getByRole("dialog");
    const source = institutionId(atlas, "SGVHT");
    const target = institutionId(atlas, "Helaba");
    const lineId = `total ${source} ${target}`;
    await open(page, "Helaba");
    await show(page, "Vermögen");
    const opening = observed
      ? await page.evaluate(() => window.holdingsPaintedPose())
      : undefined;
    if (observed) expect(opening).toMatchObject({ focus: target, way: false });
    await link(page, "Land Hessen", "Helaba").dispatchEvent("click");
    await expect(wayResult(page)).toContainText("Gesamtanteil32,61 %");
    await expect(wayResult(page)).toContainText(
      `${helabaOwnPart}, das erhöht den Anteil der übrigen Eigentümer.`,
    );
    await page.getByRole("button", { name: "Rechenweg" }).click();
    await expect(panel).toContainText("30,07 % ÷ (100 % − 7,77 %) ≈ 32,61 %");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Zurück", exact: true }).click();

    // The missing holders keep their share of the adjusted stake in the circle.
    // The legal path still starts from the original 50% tranche.
    if (opening)
      await expect
        .poll(() => page.evaluate(() => window.holdingsPaintedPose()))
        .toEqual(opening);
    const sgvht = link(page, "SGVHT", "Helaba");
    if (!opening || (await sgvht.count())) await sgvht.dispatchEvent("click");
    else {
      const restored = await page.evaluate(
        (id) => window.holdingsObserved(id),
        lineId,
      );
      expect(restored.focus).toBe(opening.focus);
      expect(restored.camera).toEqual(opening.camera);
      const line = restored.lines.find(
        (l) => l.source === source && l.target === target,
      );
      expect(line?.label).toBe("32,73 % Halter nicht bekannt");
      await tapPaintedHolding(page, restored, line!.id);
    }
    await expect(wayResult(page)).toContainText("Halter nicht bekannt");
    await expect(wayResult(page)).toContainText("32,73 %");
    await expect(wayResult(page)).toContainText(helabaOwnPart);
    await page.getByRole("button", { name: "Rechenweg" }).click();
    await expect(panel).toContainText(
      "32,73 % am Ziel werden für unbekannte Halter beim Verband SGVHT belassen.",
    );
    await expect(panel).toContainText(
      "60,38 % der Verbandsanteile entfallen auf unbekannte Halter.",
    );
    await expect(panel).toContainText("Gesondert: rechtlicher Beteiligungsweg");
    await expect(panel).toContainText("Gesamt, soweit erfasst50,00 %");
  });
});

test("Ein Weg über zwei Kreisstationen nennt den Eigenanteil der Helaba", async ({
  page,
}) => {
  await open(page, "Land Hessen");
  await show(page, "Vermögen");
  const quote = await approachLine(
    page,
    "Land Hessen",
    "Land Hessen",
    "MBG Thüringen",
  );
  await quote.press("Enter");
  await expect(wayResult(page)).toContainText(helabaOwnPart);
  await expect(wayResult(page)).not.toContainText("SGVHT hält");
});

test("Ein Kreis ohne Eigentümer außerhalb bleibt offen und nennt den Grund", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(
    page,
    snapshotOf([
      ["Holding", "Bank", "100/100"],
      ["Bank", "Holding", "100/100"],
    ]),
  );
  await open(page, "Bank");
  await show(page, "Vermögen");
  await link(page, "Holding", "Bank").first().dispatchEvent("click");
  await expect(wayResult(page)).toContainText("offen");
  await expect(wayResult(page)).toContainText(
    "Bank hält über Holding 100 % an sich selbst, außerhalb davon ist kein Eigentümer bekannt.",
  );
});

test("Am Zweckverband selbst stehen Bruch, Prozentwert und der Hinweis zu den Stimmen", async ({
  page,
}) => {
  await open(page, "Landkreis Leer");
  await show(page, "Einfluss");
  await link(page, "Landkreis Leer", "Zweckverband LeerWittmund").click();
  await expect(wayResult(page)).toContainText("38,89 %");
  await settled(page);
  await expect(
    link(page, "Landkreis Leer", "Zweckverband LeerWittmund"),
  ).toHaveText("7/18 (38,89 %)");
  await page.getByRole("button", { name: "Rechenweg" }).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText(
    "An Zweckverband LeerWittmund zählt der Anteil am Zweckverband. Die Stimmen können davon abweichen.",
  );
  await expect(
    panel.getByRole("button", {
      name: "Beziehung Landkreis Leer zu Zweckverband LeerWittmund",
    }),
  ).toHaveText("7/18 (38,89 %)");
});

test.describe(() => {
  test.use({ observeHoldings: true });
  const owner = "Lüneburgische Landschaft";
  const brandkasse = "Brandkasse Hannover";
  const relationId = "lueneburgische-landschaft-lbk";
  const pair = "lueneburgische-landschaft landschaftliche-brandkasse-hannover";

  const landscape = (page: Page) =>
    net(page).getByRole("button", { name: owner, exact: true });

  /** A dense opening may show the star and stroke before their labels fit. */
  async function revealLandscapeLabel(page: Page, label: Locator) {
    const institution = landscape(page);
    for (let notch = 0; notch < 8 && !(await label.isVisible()); notch++) {
      await expect(institution).toBeInViewport();
      const box = (await institution.boundingBox())!;
      await zoom(page, "in", {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });
      await settled(page);
    }
    await expect(label).toBeInViewport({ ratio: 1 });
  }

  async function tapStroke(page: Page, id: string) {
    await settled(page);
    const point = process.env.ATLAS_URL
      ? await onLine(page, owner, brandkasse, 0.65)
      : await page.evaluate((id) => window.holdingsStrokePoint(id), id);
    expect(point, `Treffer auf dem gezeichneten Strich: ${id}`).toBeDefined();
    const { x, y } = point!;
    if (phone(page)) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  }

  async function expectTrägerschaft(page: Page) {
    const panel = page.getByRole("dialog", { name: "Detailansicht" });
    const connection = panel.getByRole("region", { name: "Verbindung" });
    await expect(connection.getByRole("heading", { level: 2 })).toHaveText(
      `${owner} → ${brandkasse}`,
    );
    await expect(connection).toContainText("ist Träger von");
    await expect(
      connection.getByRole("heading", { name: "Quelle" }),
    ).toBeVisible();
    await connection.getByRole("button", { name: "Wortlaut" }).click();
    await expect(panel).toContainText(
      "Träger der Brandkasse sind die sechs historischen Landschaften",
    );
    await panel.getByRole("button", { name: "Schließen" }).click();
  }

  for (const sight of ["Einfluss", "Vermögen"] as const) {
    test(`Offene Trägerschaft in „${sight}“: Fokus über Zeichen und Namen der Landschaft`, async ({
      page,
    }) => {
      await open(page, brandkasse);
      await show(page, sight);
      const institution = landscape(page);
      const label = institution.locator("span");
      for (const target of [institution, label]) {
        if (target === label) await revealLandscapeLabel(page, label);
        await expect(target).toBeInViewport({ ratio: 1 });
        await tap(page, target);
        await expect(title(page)).toHaveText(owner);
        await expect(wayResult(page)).toHaveCount(0);
        await expect(sightButton(page)).toHaveAccessibleName(
          `Ansicht: ${sight}`,
        );
        await back(page).click();
        await expect(title(page)).toHaveText(brandkasse);
        await expect(sightButton(page)).toHaveAccessibleName(
          `Ansicht: ${sight}`,
        );
        await settled(page);
      }
    });

    for (const entry of ["Linie", "„offen“"] as const) {
      test(`Offene Trägerschaft in „${sight}“: Weg über ${entry}`, async ({
        page,
      }) => {
        await open(page, brandkasse);
        await show(page, sight);
        const quote = link(page, owner, brandkasse);
        if (entry === "Linie") await tapStroke(page, `total ${pair}`);
        else {
          const openQuote = quote.filter({ hasText: /^offen$/ });
          await revealLandscapeLabel(page, openQuote);
          await tap(page, openQuote);
        }
        await expect(wayResult(page)).toHaveAccessibleName(
          `Weg von ${owner} zu ${brandkasse}`,
        );
        await expect(title(page)).toHaveText(brandkasse);
        expect(await names(page)).toEqual([owner, brandkasse]);
        await expect(net(page).locator(".quote:not(.beyond)")).toHaveCount(1);
        await expect(quote).toHaveText("offen");
        if (entry === "Linie") await tapStroke(page, `step ${pair}`);
        else await tap(page, quote);
        await expectTrägerschaft(page);
        await wayResult(page)
          .getByRole("button", { name: "Beziehung" })
          .click();
        await expectTrägerschaft(page);
        await back(page).click();
        await expect(wayResult(page)).toHaveCount(0);
        await settled(page);
      });
    }
  }

  test("In „Unmittelbar“ wechselt die Institution den Fokus, ihre Linie öffnet die Beziehung", async ({
    page,
  }) => {
    await open(page, brandkasse);
    await tap(
      page,
      net(page).getByRole("button", { name: owner, exact: true }),
    );
    await expect(title(page)).toHaveText(owner);
    await expect(sightButton(page)).toHaveAccessibleName(
      "Ansicht: Unmittelbar",
    );
    await back(page).click();
    await expect(title(page)).toHaveText(brandkasse);
    await tapStroke(page, relationId);
    await expectTrägerschaft(page);
    await expect(wayResult(page)).toHaveCount(0);
  });
});

test("Escape schließt erst das Blatt, dann den Weg", async ({ page }) => {
  await open(page, oldenburg);
  await show(page, "Einfluss");
  const share = figure(page, "Brandkasse Hannover");
  await share.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Rechenweg" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(way(page)).toBeVisible();
  // In the search it only clears what was typed.
  await page.getByRole("searchbox").fill("Helaba");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(way(page)).toBeVisible();
  await page.getByRole("button", { name: "Rechenweg" }).focus();
  await page.keyboard.press("Escape");
  await expect(way(page)).toHaveCount(0);
  await expect(share).toBeFocused();
  await expect(sightButton(page)).toHaveAccessibleName("Ansicht: Einfluss");
});

test("Der Fokus kommt zurück, auch wenn der Weg eben erst zur Ruhe kam", async ({
  page,
}) => {
  await open(page, oldenburg);
  await show(page, "Einfluss");
  const share = figure(page, "Brandkasse Hannover");
  await share.focus();
  await page.keyboard.press("Enter");
  await settled(page);
  // Escape between the net coming to rest and the page drawing that: the way
  // closes while its last picture is still to come.
  await net(page).evaluate(
    (el) =>
      new Promise<void>((done) => {
        new MutationObserver((_, observer) => {
          if (el.getAttribute("aria-busy") !== "false") return;
          observer.disconnect();
          document.body.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
          );
          done();
        }).observe(el, { attributeFilter: ["aria-busy"] });
        // Draws the way once more, so that it comes to rest again.
        document
          .querySelector<HTMLElement>('[aria-label="Vergrößern"]')!
          .click();
      }),
  );
  await expect(way(page)).toHaveCount(0);
  await expect(share).toBeFocused();
});

test("Zurück führt vom vollständigen Weg über das Netz zur vorigen Institution", async ({
  page,
}) => {
  await open(page, "Helaba");
  await open(page, "NORD/LB");
  await show(page, "Vermögen");
  await link(page, "Land Niedersachsen", "NORD/LB").click();
  await expect(wayResult(page)).toBeVisible();
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(wayResult(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("NORD/LB");
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Helaba");
});
