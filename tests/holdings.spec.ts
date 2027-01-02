import { renderHistoricalAtlas } from "./render.ts";
import { test, expect, type Page } from "@playwright/test";
import {
  approachLine,
  backToNet,
  calculation,
  choose,
  pan,
  settled,
  show,
  sightButton,
  title,
  wayResult,
  wholeNet,
  zoom,
} from "./controls.ts";
import { pathToFileURL } from "node:url";
import { drawn, places } from "./map.ts";
import { atlas } from "../src/model.ts";
import { figureText } from "../src/lines.ts";
import { recordedLinesOf } from "../src/net-of.ts";
import { clamp } from "../src/point.ts";
import { assetExpectation, assetStakeValue, institutionId } from "./stock.ts";
import { example } from "./example.ts";
import { renderAtlas } from "./render.ts";
import { holdingsNativeUrl } from "./holdings-native.ts";
import { exactComputedStroke, exactRecordedStroke } from "./holdings-stroke.ts";
import { proveHoldingsCloud } from "./holdings-cloud-proof.ts";
import { proveQuoteRoom, tapPaintedHolding } from "./holdings-quote-proof.ts";
import { completeMapName } from "./selected-name.ts";
import type {} from "./holdings-native-entry.ts";

const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
const parts = (page: Page) => {
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  return {
    network,
    panel,
    toggle: sightButton(page),
    /** All figures around the chosen institution. */
    figures: network.locator(".quote:not(.unlabeled)"),
    /** The figure on the line between two institutions. */
    figure: (from: string, to: string) =>
      network.getByRole("button", { name: `${from} → ${to} · ` }),
    /** The places to open the lines of the chosen institution. */
    lines: network.locator(".quote:not(.beyond)"),
    /** Whether a line is solid, dashed or dotted in the picture. */
    dash: async (from: string, to: string) =>
      (await drawn(page, from, to)).dash,
    node: (name: string) => network.getByRole("button", { name, exact: true }),
    choose: (name: string) => choose(page, name),
  };
};

/** What the view „Vermögen“ says beside its figures. */
const hint = "Rechnerischer Anteil, kein Anspruch auf Auszahlung.";

const assets = (name: string) =>
  assetExpectation(atlas, institutionId(atlas, name));

async function openAssetsNotes(page: Page, name: string) {
  const label = "Besondere Quoten";
  await expect(sightButton(page)).toHaveAccessibleDescription(label);
  await page.getByRole("button", { name: label, exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Detailansicht" });
  await expect(panel.getByRole("heading", { name: label })).toBeVisible();
  await expect(panel.getByRole("heading", { name, exact: true })).toBeVisible();
  const omitted = assets(name).without;
  if (omitted)
    await expect(panel.getByText(omitted, { exact: true })).toBeVisible();
  await expect(panel.getByText(hint, { exact: true })).toBeVisible();
  return panel;
}

// In a dense net, an opening control can give way to a painted line and an
// individually reachable quote. Compare the selected net, not the DOM count.
async function assetsOpening(page: Page, name: string) {
  const id = institutionId(atlas, name);
  const { stakes, supported } = atlas.assetsNet(id);
  const expected = [...stakes, ...supported]
    .map(({ source, target }) => `total ${source} ${target}`)
    .sort();
  const opening = await page.evaluate(() => window.holdingsObserved());
  expect(opening.focus).toBe(id);
  expect(opening.lines.map((l) => l.id).sort()).toEqual(expected);
  expect(
    opening.evidence.lines
      .filter((l) => l.painted)
      .map((l) => l.id)
      .sort(),
  ).toEqual(expected);
  return opening;
}

const directFigures = (name: string) => {
  const id = institutionId(atlas, name);
  return atlas.graph.relationships.filter(
    (r) =>
      (r.source === id || r.target === id) &&
      (r.bp !== null || r.associationBp != null),
  ).length;
};

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("Eine bekannte Beteiligungskette nennt genau den Eigentümer und seinen Gesamtanteil", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(page, example);
  const { choose, toggle, figure, figures, lines, network } = parts(page);
  await choose("Bank A");
  await show(page, "Vermögen");
  // Land owns the holding outright and owns another quarter of Bank A directly.
  // 100 % × 75 % + 25 % = 100 %. The holding must disappear.
  await expect(toggle).toHaveAccessibleDescription(`Ohne Holding. ${hint}`);
  await expect(figure("Land", "Bank A")).toHaveText("100 %");
  await expect(figure("Holding", "Bank A")).toHaveCount(0);
  await expect(figures).toHaveCount(1);
  await expect(lines).toHaveCount(1);
  await expect(network.locator(".planet:not(.fade)")).toHaveCount(2);
});

test("Vermögen blendet die Holding aus und zeigt nur noch die Eigentümer dahinter", async ({
  page,
  browserName,
}) => {
  // WebKit reached 30s on the return to the direct net, before its quote audit.
  if (browserName === "webkit") test.setTimeout(60_000);
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, toggle, figure, figures, lines, dash, node, network, panel } =
    parts(page);
  await expect(toggle).toBeDisabled();
  await choose("BayernLB");
  await expect(toggle).toHaveAccessibleName("Ansicht: Unmittelbar");
  await expect(page.locator(".holdings p")).toHaveCount(0);
  await expect(figure("BayernLB Holding AG", "BayernLB")).toHaveText(
    "100,00 %",
  );
  const fresh = process.env.ATLAS_URL
    ? undefined
    : await page.evaluate(() => window.holdingsObserved());
  await show(page, "Vermögen");
  await openAssetsNotes(page, "BayernLB");
  await expect(panel).toContainText("Als mittelbar gemeldete Quote: 20,00 %");
  await expect(panel).toContainText(
    "Unmittelbares wirtschaftliches Eigentum: offen.",
  );
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(figures).toHaveCount(assets("BayernLB").figures);
  await expect(figure("Freistaat Bayern", "BayernLB")).toHaveText("80,17 %");
  await expect(figure("SVB", "BayernLB")).toHaveText(
    "offen Klassenzuordnung offen",
  );
  await expect(node("Freistaat Bayern")).toBeInViewport();
  await expect(network.locator(".planet:not(.fade)")).toHaveCount(
    assets("BayernLB").members.length,
  );
  // Only lines to the chosen institution remain.
  await expect(lines).toHaveCount(assets("BayernLB").lines);
  expect(await dash("SVB", "BayernLB")).toBe("dashed");
  await page.getByRole("button", { name: "Hilfe", exact: true }).click();
  await expect(
    panel.getByText(/Gestrichelt · ganz oder teilweise mittelbar/),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Schließen" }).click();

  await calculation(page, figure("Freistaat Bayern", "BayernLB"));
  const path = panel.getByRole("listitem", {
    name: "Mittelbar über BayernLB Holding AG",
  });
  await expect(path).toContainText("80,17 % × 100 % ≈ 80,17 %");
  await expect(path).toContainText("Freistaat Bayern");
  await expect(panel).not.toContainText("rund 80,17 %");
  await backToNet(page);
  await toggle.click();
  await settled(page);
  const expected = directFigures("BayernLB");
  const count = await figures.count();
  if (process.env.ATLAS_URL) await expect(figures).toHaveCount(expected);
  else {
    const opening = await page.evaluate(() => window.holdingsObserved());
    const institution = institutionId(atlas, "BayernLB");
    const recorded = recordedLinesOf(
      atlas.graph,
      (id) => atlas.profile(id).short,
    ).filter(
      (line) => line.source === institution || line.target === institution,
    );
    const recordedIds = recorded.map(({ id }) => id).sort();
    const quotes = recorded.filter(({ value }) => value);
    expect(opening.focus).toBe(institution);
    expect(opening.lines.map(({ id }) => id).sort()).toEqual(recordedIds);
    expect(opening.evidence.lines.map(({ id }) => id).sort()).toEqual(
      recordedIds,
    );
    expect(quotes).toHaveLength(expected);
    expect(
      opening.lines
        .filter((l) => l.quote)
        .map((l) => l.id)
        .sort(),
    ).toEqual(quotes.map(({ id }) => id).sort());
    expect(opening.evidence.lines.every((l) => l.painted && l.hit)).toBe(true);
    const observed = quotes.map((quote) => {
      const line = opening.lines.find(({ id }) => id === quote.id)!;
      const witness = opening.evidence.lines.find(({ id }) => id === quote.id)!;
      const text = figureText(quote);
      expect(line.label, quote.id).toBe(text);
      if (witness.quote !== undefined)
        expect(witness.quote, quote.id).toBe(text);
      return { line, text, painted: witness.quote ?? null };
    });
    await test.info().attach("Direkte BayernLB-Quoten im Öffnungsbild", {
      body: JSON.stringify(
        observed.map(({ line, text, painted }) => ({
          id: line.id,
          expected: text,
          painted,
        })),
      ),
      contentType: "application/json",
    });
    const { width, height, foot } = opening.screen;
    const missing = observed
      .filter(({ painted }) => painted === null)
      .map(({ line, text }) => {
        const outgoing = line.source === institution;
        const endpoint = outgoing ? line.to : line.from;
        const memberId = outgoing ? line.target : line.source;
        const { x, y } = endpoint;
        return {
          line,
          text,
          endpoint,
          memberId,
          clipped: x < 0 || x >= width || y < 0 || y >= height - foot,
        };
      });
    const crowded = missing.filter(({ clipped }) => !clipped);
    for (const [index, { line }] of crowded.entries()) {
      if (index) {
        await choose("BayernLB");
        const start = await page.evaluate(() => window.holdingsPaintedPose());
        expect(start).toMatchObject({
          focus: institution,
          camera: opening.camera,
          way: false,
        });
      }
      await proveQuoteRoom(page, opening, line, { expected, count });
    }
    // Returning from the way retains the camera. It can crop neighbors
    // which were fully shown when BayernLB was first chosen.
    for (const { line, text, memberId, endpoint } of missing.filter(
      ({ clipped }) => clipped,
    )) {
      const firstQuote = fresh?.evidence.lines.find(({ id }) => id === line.id);
      const firstMember = fresh?.evidence.members.find(
        ({ id }) => id === memberId,
      );
      expect(fresh?.focus).toBe(institution);
      expect(firstQuote, line.id).toMatchObject({
        painted: true,
        hit: true,
        quote: text,
      });
      expect(firstMember, memberId).toMatchObject({ painted: true, hit: true });

      const from = atlas.profile(line.source).short;
      const to = atlas.profile(line.target).short;
      const quote = await approachLine(page, "BayernLB", from, to, true);
      await expect(quote).toBeInViewport({ ratio: 1 });
      await expect(quote).toHaveText(text);
      const near = await page.evaluate(
        (id) => window.holdingsObserved(id),
        line.id,
      );
      const nearQuote = near.evidence.lines.find(({ id }) => id === line.id);
      const nearMember = near.evidence.members.find(
        ({ id }) => id === memberId,
      );
      expect(near.focus).toBe(institution);
      expect(near.camera).not.toEqual(opening.camera);
      expect(nearQuote, line.id).toMatchObject({
        painted: true,
        hit: true,
        quote: text,
      });
      expect(nearMember, memberId).toMatchObject({
        painted: true,
        symbol: true,
        hit: true,
      });
      expect(
        completeMapName(nearMember?.name ?? [], atlas.profile(memberId).short),
      ).toBe(true);
      await test
        .info()
        .attach("Direktquote am zuvor abgeschnittenen Kartenrand", {
          body: JSON.stringify({
            id: line.id,
            endpoint,
            screen: opening.screen,
            fresh: { quote: firstQuote, member: firstMember },
            returned: { camera: opening.camera },
            near: { camera: near.camera, quote: nearQuote, member: nearMember },
          }),
          contentType: "application/json",
        });
    }
  }
  await wholeNet(page);
  await expect(toggle).toBeDisabled();
});

test("Unmittelbare und mittelbare Anteile zählen zusammen und führen zum Rechenweg", async ({
  page,
  browserName,
}) => {
  // WebKit needs the complex proof budget for both focused map scenes.
  if (browserName === "webkit") test.setTimeout(60_000);
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, toggle, figure, lines, dash, network, panel } = parts(page);
  await choose("Land Niedersachsen");
  const share = figure("Land Niedersachsen", "NORD/LB");
  await expect(share).toHaveText("9,12 %");
  await show(page, "Vermögen");
  await expect(
    await approachLine(
      page,
      "Land Niedersachsen",
      "Land Niedersachsen",
      "NORD/LB",
      true,
    ),
  ).toHaveText("58,11 %");
  await expect(toggle).toHaveAccessibleDescription(
    assets("Land Niedersachsen").description,
  );
  // A Bank between two others remains.
  await verifyAssetQuote(page, "Land Niedersachsen", "NBank", "100 %");
  // The view stays when the focus changes and on the way back.
  await choose("NORD/LB");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  // The actual painted lines retain every share even when their controls need
  // more space. The separate dense-net case verifies every near control.
  const whole = lines.and(page.locator('[aria-label*="Gesamtanteil"]'));
  const owned = network.getByRole("button", { name: / → NORD\/LB · / });
  const quotes = (names: string[]) =>
    names.flatMap((name) => name.match(/[\d,]+ %|offen/)?.[0] ?? []);
  const nord = institutionId(atlas, "NORD/LB");
  const opening = process.env.ATLAS_URL
    ? undefined
    : await assetsOpening(page, "NORD/LB");
  const [shares, holders] = opening
    ? [
        quotes(
          opening.lines
            .filter((l) => l.name.includes(" · Gesamtanteil "))
            .map((l) => l.name),
        ),
        quotes(
          opening.lines.filter((l) => l.target === nord).map((l) => l.name),
        ),
      ]
    : [
        quotes(
          await whole.evaluateAll((all) => all.map((el) => el.ariaLabel!)),
        ),
        quotes(
          await owned.evaluateAll((all) => all.map((el) => el.ariaLabel!)),
        ),
      ];
  expect(shares.sort()).toEqual(assets("NORD/LB").stakeValues.sort());
  const focusShare = figure("Land Niedersachsen", "NORD/LB");
  await expect(focusShare).toBeInViewport({ ratio: 1 });
  await expect(focusShare).toHaveText("58,11 %");
  // The owners together hold all of it.
  expect(holders).toHaveLength(assets("NORD/LB").owners);
  const sum = holders.reduce(
    (total, quote) => total + parseFloat(quote.replace(",", ".")),
    0,
  );
  expect(sum).toBeCloseTo(100, 5);
  if (opening) {
    const line = (source: string) =>
      opening.lines.find((l) => l.source === source && l.target === nord);
    const witness = (stroke: ReturnType<typeof line>) =>
      opening.evidence.lines.find((e) => e.id === stroke?.id);
    const combined = line("ni");
    const remaining = line("svn");
    expect(exactComputedStroke(combined, witness(combined))).toBe(true);
    expect(witness(combined)?.quote).toBe("58,11 %");
    expect(exactRecordedStroke(remaining, witness(remaining))).toBe(true);
  } else {
    expect(await dash("Land Niedersachsen", "NORD/LB")).toBe("dashed");
    expect(await dash("SVN", "NORD/LB")).toBe("solid");
  }
  await page.getByRole("button", { name: /^Zurück/ }).click();
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  const calculated = await approachLine(
    page,
    "Land Niedersachsen",
    "Land Niedersachsen",
    "NORD/LB",
    true,
  );
  await calculation(page, calculated);
  await expect(panel).toContainText("Land Niedersachsen an NORD/LB");
  await expect(panel).toContainText("9,12 % + 48,99 % ≈ 58,11 %");
  await backToNet(page);
  await show(page, "Unmittelbar");
  await expect(title(page)).toHaveText("Land Niedersachsen");
  await expect(share).toHaveAccessibleName(/9,12 %/);
  const direct = share.and(network.locator(".quote:not(.beyond,.unlabeled)"));
  const returned = process.env.ATLAS_URL
    ? undefined
    : await page.evaluate(() => window.holdingsObserved("ni-nordlb"));
  if (returned) {
    const [line] = returned.lines;
    expect(returned.focus).toBe("ni");
    expect(line).toMatchObject({ id: "ni-nordlb", label: "9,12 %" });
    expect(exactRecordedStroke(line, returned.evidence.lines[0])).toBe(true);
    if (!(await direct.count())) {
      const { width, height, foot } = returned.screen;
      const x = width / 2;
      const y = (height - foot) / 2;
      const middle = { x: returned.zone.x + x, y: returned.zone.y + y };
      await pan(page, middle, {
        x: middle.x + clamp(x - line.to.x, -width / 3, width / 3),
        y: middle.y + clamp(y - line.to.y, -height / 3, height / 3),
      });
      await settled(page);
    }
  }
  // Reopen the same focus if the pan stops short of the painted quote.
  const reopened = !(await direct.count());
  if (reopened) await choose("Land Niedersachsen");
  await expect(direct).toBeInViewport({ ratio: 1 });
  await expect(direct).toHaveText("9,12 %");
  if (returned) {
    const near = await page.evaluate(() =>
      window.holdingsObserved("ni-nordlb"),
    );
    expect(near.focus).toBe("ni");
    expect(near.evidence.lines[0]).toMatchObject({
      id: "ni-nordlb",
      painted: true,
      hit: true,
      quote: "9,12 %",
    });
    await test.info().attach("Direktanteil nach der Rückkehr zur Karte", {
      body: JSON.stringify({ returned, reopened, near }),
      contentType: "application/json",
    });
  }
});

async function verifyAssetOpening(page: Page, name: string) {
  if (process.env.ATLAS_URL)
    await expect(parts(page).figures).toHaveCount(assets(name).figures);
  else await assetsOpening(page, name);
}

async function verifyAssetQuote(
  page: Page,
  from: string,
  to: string,
  share: string,
) {
  const control = parts(page).figure(from, to);
  if (
    process.env.ATLAS_URL ||
    ((await control.count()) && (await control.textContent()))
  ) {
    await expect(control).toHaveText(share);
    return;
  }

  const source = institutionId(atlas, from);
  const target = institutionId(atlas, to);
  const opening = await page.evaluate(() => window.holdingsObserved());
  const line = opening.lines.find(
    (line) => line.source === source && line.target === target,
  );
  if (!line || !opening.focus)
    throw new Error(`Missing line from ${from} to ${to}`);
  expect(line.label).toBe(share);
  // The full figure can be painted beside the station without a DOM label.
  const visible = opening.evidence.lines.find(
    (witness) => witness.id === line.id,
  );
  const near =
    visible?.quote === share
      ? opening
      : await proveQuoteRoom(page, opening, line, { expected: share });
  await tapPaintedHolding(page, near, line.id);
  const way = page.getByRole("region", {
    name: `Weg von ${from} zu ${to}`,
    exact: true,
  });
  await expect(way).toContainText(share);
  // Continue the remaining checks at the regular opening zoom.
  await choose(page, atlas.profile(opening.focus).short);
}

const osnabrueckBank = "Sparkasse Osnabrück";

test("Belegte Anteile gehen durch den Zweckverband Osnabrück", async ({
  page,
}) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, toggle } = parts(page);
  await choose("Landkreis Osnabrück");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    assets("Landkreis Osnabrück").description,
  );
  // Three Sparkassen and the SVN with its researched holdings.
  await verifyAssetOpening(page, "Landkreis Osnabrück");
  for (const [bank, share] of [
    ["SVN", "5,72 %"],
    ["NORD/LB", "0,51 %"],
    [osnabrueckBank, "50,00 %"],
    ["Kreissparkasse Bersenbrück", "100 %"],
    ["Kreissparkasse Melle", "100 %"],
  ])
    await verifyAssetQuote(page, "Landkreis Osnabrück", bank, share);
});

test("In der Vermögensansicht der Sparkasse Osnabrück stehen beide Träger", async ({
  page,
}) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  await choose(page, osnabrueckBank);
  await show(page, "Vermögen");
  await verifyAssetOpening(page, osnabrueckBank);
  for (const owner of ["Stadt Osnabrück", "Landkreis Osnabrück"])
    await verifyAssetQuote(page, owner, osnabrueckBank, "50,00 %");
});

test("Beim Göttinger Zweckverband bleibt die unbekannte Quote beim Verband", async ({
  page,
}) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, toggle, figure } = parts(page);
  // The sole sponsoring association stays at 100%; its members' shares are open.
  await choose("Sparkasse Göttingen");
  await show(page, "Vermögen");
  await verifyAssetOpening(page, "Sparkasse Göttingen");
  await expect(
    figure("Zweckverband Göttingen", "Sparkasse Göttingen"),
  ).toHaveAccessibleName(/100 % · Halter nicht bekannt/);
  for (const owner of ["Stadt Göttingen", "Landkreis Göttingen"])
    await expect(figure(owner, "Sparkasse Göttingen")).toHaveCount(0);
  await expect(figure("Sparkasse Göttingen", "SVN")).toHaveText("3,54 %");
  await choose("Landkreis Göttingen");
  await expect(toggle).toHaveAccessibleDescription(
    assets("Landkreis Göttingen").description,
  );
  await choose("Zweckverband Göttingen");
  await show(page, "Unmittelbar");
  for (const owner of ["Stadt Göttingen", "Landkreis Göttingen"])
    await expect(figure(owner, "Zweckverband Göttingen")).toBeVisible();
});

test("Eine Stiftung als Mitträgerin steht am Ende der Kette", async ({
  page,
}) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, toggle, figure, figures } = parts(page);
  await choose("Weser-Elbe Sparkasse");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    assets("Weser-Elbe Sparkasse").description,
  );
  if (process.env.ATLAS_URL)
    await expect(figures).toHaveCount(assets("Weser-Elbe Sparkasse").figures);
  else await assetsOpening(page, "Weser-Elbe Sparkasse");
  await expect(figure("Weser-Elbe Sparkasse", "SVN")).toHaveText("1,81 %");
  for (const owner of ["Landkreis Cuxhaven", "Sparkassenstiftung Bremerhaven"])
    await expect(figure(owner, "Weser-Elbe Sparkasse")).toHaveText("50,00 %");
});

test("Hinter dem SVN stehen nur seine eigenen Beteiligungen, das Datenblatt folgt dem Netz", async ({
  page,
}) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, figure, network } = parts(page);
  await choose("Sparkasse Hannover");
  await show(page, "Vermögen");
  await expect(figure("Sparkasse Hannover", "NORD/LB")).toHaveText("1,48 %");
  // Only the active relationships belong to the calculated net. The surrounding
  // recorded network can still offer its own separate targets.
  if (!process.env.ATLAS_URL) {
    const opening = await assetsOpening(page, "Sparkasse Hannover");
    const expected = assets("Sparkasse Hannover").members;
    expect(
      opening.evidence.members
        .filter((member) => member.painted)
        .map(({ id }) => atlas.profile(id).short)
        .sort(),
    ).toEqual(expected.sort());
  }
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
    .toEqual(assets("Sparkasse Hannover").members.sort());
  await expect(
    network.locator('.quote:not(.beyond)[aria-label*="VöV Rück"]'),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const holdings = sheet.getByRole("region", { name: "Beteiligungen" });
  const all = holdings.getByRole("button", {
    name: "Alle Beteiligungen anzeigen",
  });
  if (await all.count()) await all.click();
  const names = await holdings
    .getByRole("button", { name: /^Beziehung zu / })
    .allTextContents();
  expect(names.length).toBeGreaterThan(0);
  await expect(
    holdings.getByRole("button", { name: /^Beziehung zu NORD\/LB · / }),
  ).toContainText("1,48 %");
  await expect(
    holdings.getByRole("button", { name: /^Beziehung zu VöV Rück/ }),
  ).toHaveCount(0);
});

test("Um einen Versicherer bleiben Versicherer und Träger ohne Anteil stehen", async ({
  page,
  browserName,
}) => {
  // The full WebKit cloud audit, native quote opening and holder proof took 64s.
  if (browserName === "webkit") test.setTimeout(90_000);
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, toggle, figure, figures, lines, dash, panel } = parts(page);
  await choose("Brandkasse Hannover");
  await show(page, "Vermögen");
  await expect(toggle).toHaveAccessibleDescription(
    assets("Brandkasse Hannover").description,
  );
  // Every calculated stroke is present, including the Landschaften without
  // a known amount. Deferred DOM controls need their own reachable witnesses.
  const expected = assets("Brandkasse Hannover").lines;
  const count = await lines.count();
  const opening = process.env.ATLAS_URL
    ? undefined
    : await assetsOpening(page, "Brandkasse Hannover");
  const nearDetails =
    opening?.cloud && count < expected
      ? await proveHoldingsCloud(
          page,
          opening.focus!,
          { count, expected },
          { viaDirect: true },
        )
      : undefined;
  if (!nearDetails) await expect(lines).toHaveCount(expected);
  // On a phone the smallest wait for more room.
  expect(await figures.count()).toBeGreaterThan(9);
  // The actual stock may add or remove a capital entitlement at Consal.
  const consal = assetStakeValue(atlas, "Brandkasse Hannover", "Consal");
  if (consal === undefined)
    await expect(figure("Brandkasse Hannover", "Consal")).toHaveCount(0);
  else
    await expect(figure("Brandkasse Hannover", "Consal")).toHaveAccessibleName(
      new RegExp(`(?:^|\\D)${consal}(?:$|\\D)`),
    );
  // A genuine intermediate remains an independent example of indirect capital.
  const oldenburg = await approachLine(
    page,
    "Brandkasse Hannover",
    "Brandkasse Hannover",
    "ALTE OLDENBURGER Kranken",
    true,
  );
  await expect(oldenburg).toHaveText("60,00 %");
  if (process.env.ATLAS_URL)
    expect(await dash("Brandkasse Hannover", "ALTE OLDENBURGER Kranken")).toBe(
      "dashed",
    );
  else {
    const source = institutionId(atlas, "Brandkasse Hannover");
    const target = institutionId(atlas, "ALTE OLDENBURGER Kranken");
    const id = `total ${source} ${target}`;
    const actual = await page.evaluate((id) => window.holdingsObserved(id), id);
    const line = actual.lines.find((line) => line.id === id);
    const evidence = actual.evidence.lines.find((line) => line.id === id);
    await test.info().attach("actual-computed-stroke", {
      body: JSON.stringify({ line, evidence }),
      contentType: "application/json",
    });
    expect(actual.lines).toHaveLength(1);
    expect(exactComputedStroke(line, evidence)).toBe(true);
  }
  await choose("Brandkasse Hannover");
  const life = figure("Brandkasse Hannover", "Provinzial Leben Hannover");
  if (await life.count())
    await expect(life).toHaveAccessibleName(
      /Gesamtanteil 90,00 %, nur unmittelbar/,
    );
  await verifyAssetQuote(
    page,
    "Brandkasse Hannover",
    "Provinzial Leben Hannover",
    "90,00 %",
  );
  const source = "Brandkasse Hannover";
  const target = "Provinzial Kranken Hannover";
  const targetId = institutionId(atlas, target);
  const healthId = `total ${institutionId(atlas, source)} ${targetId}`;
  if (nearDetails) {
    const witness = nearDetails.get(healthId);
    expect(witness?.quote).toBe("60,00 %");
    expect(witness?.at).toBeDefined();
    const from = await page.evaluate(() => window.holdingsObserved());
    if (witness!.pose.startsWith("near:")) {
      // Reproduce the independently witnessed anchor and factor with inputs
      // on the app's map. This quote opens near Provinzial Leben.
      const [, anchorId, factor, destination] = witness!.pose.split(":");
      const anchor = from.cloud?.positions.find(({ id }) => id === anchorId);
      expect(anchor?.painted).toBe(true);
      const [x, y] = destination.split(",").map(Number);
      const middle = { x: from.zone.x + x, y: from.zone.y + y };
      await pan(
        page,
        { x: from.zone.x + anchor!.x, y: from.zone.y + anchor!.y },
        middle,
      );
      await settled(page);
      await zoom(page, "in", middle, Number(factor));
      await settled(page);
    }
    const near = await page.evaluate(
      (id) => window.holdingsObserved(id),
      healthId,
    );
    expect(near.focus).toBe(institutionId(atlas, source));
    const painted = near.evidence.lines.find(({ id }) => id === healthId);
    expect(painted).toMatchObject({
      painted: true,
      hit: true,
      quote: "60,00 %",
    });
    const member = near.evidence.members.find(({ id }) => id === targetId);
    expect(member).toMatchObject({ painted: true, symbol: true, hit: true });
    expect(completeMapName(member?.name ?? [], target)).toBe(true);
    await test
      .info()
      .attach("Provinzial Kranken: gemalte und treffbare Nahquote", {
        body: JSON.stringify({
          witness,
          from: from.camera,
          near: near.camera,
          painted,
          member,
        }),
        contentType: "application/json",
      });
    await tapPaintedHolding(page, near, healthId);
    await expect(wayResult(page)).toHaveAccessibleName(
      `Weg von ${source} zu ${target}`,
    );
    await expect(wayResult(page)).toContainText("60,00 %");
    await choose(source);
  } else await verifyAssetQuote(page, source, target, "60,00 %");
  if (process.env.ATLAS_URL) {
    expect(await dash("Lüneburgische Landschaft", "Brandkasse Hannover")).toBe(
      "solid",
    );
    await figure("Lüneburgische Landschaft", "Brandkasse Hannover").click();
  } else {
    await settled(page);
    const source = institutionId(atlas, "Lüneburgische Landschaft");
    const target = institutionId(atlas, "Brandkasse Hannover");
    const id = `total ${source} ${target}`;
    const actual = await page.evaluate((id) => window.holdingsObserved(id), id);
    expect(actual.lines).toHaveLength(1);
    const line = actual.lines[0];
    const evidence = actual.evidence.lines.find((line) => line.id === id);
    await test.info().attach("actual-holder-stroke", {
      body: JSON.stringify({ line, evidence }),
      contentType: "application/json",
    });
    expect(line.name).toBe(
      "Lüneburgische Landschaft → Brandkasse Hannover · Trägerschaft",
    );
    expect(line.quote).toBe("offen");
    expect(exactRecordedStroke(line, evidence)).toBe(true);
    await tapPaintedHolding(page, actual, id);
  }
  await wayResult(page).getByRole("button", { name: "Beziehung" }).click();
  await expect(panel.getByRole("region", { name: "Verbindung" })).toContainText(
    "ist Träger von",
  );
  await expect(panel).not.toContainText("Berechnete Beteiligung");
  await backToNet(page);
  await choose("Öffentliche Leben Oldenburg");
  await expect(toggle).toHaveAccessibleDescription(
    assets("Öffentliche Leben Oldenburg").description,
  );
  await expect(
    figure("Brandkasse Hannover", "Öffentliche Leben Oldenburg"),
  ).toHaveText("72,00 %");
});

test("Kein Name verdeckt die Stelle, an der eine Linie ohne Prozentzahl zu öffnen ist", async ({
  page,
}) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const { choose, lines, network } = parts(page);
  const covered = () =>
    network.locator(".quote.unlabeled").evaluateAll((targets) =>
      targets.flatMap((target) => {
        const { x, y, width, height } = target.getBoundingClientRect();
        const top = document.elementFromPoint(x + width / 2, y + height / 2);
        return top?.closest(".planet") ? [target.ariaLabel] : [];
      }),
    );
  await choose("Brandkasse Hannover");
  const id = institutionId(atlas, "Brandkasse Hannover");
  const openHolders = atlas.graph.relationships.filter(
    (r) =>
      (r.source === id || r.target === id) &&
      r.kinds.includes("Trägerschaft") &&
      r.bp === null &&
      r.associationBp == null,
  );
  const holders = network.locator(
    '.quote:not(.beyond)[aria-label*="Trägerschaft"]:not([aria-label*="%"])',
  );
  if (process.env.ATLAS_URL)
    await expect(holders).toHaveCount(openHolders.length);
  else {
    const opening = await page.evaluate(() => window.holdingsObserved());
    expect(opening.focus).toBe(id);
    expect(
      opening.evidence.lines
        .filter((l) => l.painted && openHolders.some((r) => r.id === l.id))
        .map((l) => l.id)
        .sort(),
    ).toEqual(openHolders.map((r) => r.id).sort());
  }
  await expect.poll(covered).toEqual([]);
  await show(page, "Vermögen");
  const expected = assets("Brandkasse Hannover").lines;
  const count = await lines.count();
  if (process.env.ATLAS_URL) await expect(lines).toHaveCount(expected);
  else {
    const opening = await assetsOpening(page, "Brandkasse Hannover");
    if (opening.cloud && count < expected)
      await proveHoldingsCloud(
        page,
        id,
        { count, expected },
        { viaDirect: true },
      );
    else await expect(lines).toHaveCount(expected);
  }
  await expect.poll(covered).toEqual([]);
  if (!process.env.ATLAS_URL) {
    const from = "Lüneburgische Landschaft",
      to = "Brandkasse Hannover";
    await approachLine(page, to, from, to);
    const relation = `total ${institutionId(atlas, from)} ${id}`;
    const near = await page.evaluate(
      (id) => window.holdingsObserved(id),
      relation,
    );
    await tapPaintedHolding(page, near, relation);
    await expect(
      page.getByRole("region", {
        name: `Weg von ${from} zu ${to}`,
        exact: true,
      }),
    ).toBeVisible();
  }
});

test("Ohne Glied zum Ausblenden kommen die mittelbaren Beteiligungen hinzu, niemand fehlt", async ({
  page,
}) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  test.setTimeout(120_000);
  const { choose, toggle, figure, figures, lines, dash } = parts(page);
  // Deutsche Rück remains visible while the indirect stake in DR Swiss appears.
  const owner = "Norddt. Ges. für Vermögensanlagen";
  await choose(owner);
  await expect(figures).toHaveCount(directFigures(owner));
  await show(page, "Vermögen");
  await expect(page.locator(".holdings p")).toHaveText(hint);
  await expect(figure(owner, "Deutsche Rück")).toHaveText("20,00 %");
  expect(await dash(owner, "Deutsche Rück")).toBe("solid");
  await expect(figure(owner, "DR Swiss")).toHaveText("14,25 %");
  expect(await dash(owner, "DR Swiss")).toBe("dashed");
  await choose("SVN");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  const notes = await openAssetsNotes(page, "SVN");
  await expect(notes).toContainText(
    "34,16 % der Verbandsanteile entfallen auf unbekannte Halter",
  );
  await notes.getByRole("button", { name: "Schließen" }).click();
  // The documented portion reaches the owners of its Sparkassen. In the dense
  // net some of those figures need the near view.
  const expected = assets("SVN").lines;
  const count = await lines.count();
  const near =
    !process.env.ATLAS_URL && count < expected
      ? await proveHoldingsCloud(page, "svn", { count, expected })
      : undefined;
  if (!near) await expect(lines).toHaveCount(expected);
  const exactShare = async (from: string, to: string, share: RegExp) => {
    const control = figure(from, to);
    if (!near || (await control.count()))
      await expect(control).toHaveAccessibleName(share);
    else {
      const id =
        "total " + institutionId(atlas, from) + " " + institutionId(atlas, to);
      const witness = near.get(id);
      expect(witness?.quote).toMatch(share);
      expect(witness?.at).toBeDefined();
    }
  };
  for (const [from, to, share] of [
    ["Region Hannover", "SVN", /16,66 %/],
    ["SVN", "Provinzial Leben Hannover", /10,00 %/],
    ["SVN", "Deutsche Rück", /0,29 %/],
  ] as const)
    await exactShare(from, to, share);
  await expect(figure("Sparkasse Hannover", "SVN")).toHaveCount(0);
  const voev = assetStakeValue(atlas, "SVN", "VöV Rück");
  if (voev === undefined)
    await expect(figure("SVN", "VöV Rück")).toHaveCount(0);
  else
    await exactShare(
      "SVN",
      "VöV Rück",
      new RegExp(`(?:^|\\D)${voev}(?:$|\\D)`),
    );
});

test("Der Knopf schaltet auch ohne abweichende Beteiligungen oder besondere Quoten", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure } = parts(page);
  await choose("BayernLB");
  await show(page, "Vermögen");
  for (const name of ["IB.SH", "Sparkasse Emden"]) {
    await choose(name);
    await expect(toggle).toBeEnabled();
    await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  }
  // The documented portion of the SVN is now followed through its owners.
  await choose("Provinzial Leben Hannover");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  await expect(
    await approachLine(
      page,
      "Provinzial Leben Hannover",
      "SVN",
      "Provinzial Leben Hannover",
      true,
    ),
  ).toHaveAccessibleName(/3,42 % · Halter nicht bekannt/);
  await choose("Region Hannover");
  await expect(
    await approachLine(
      page,
      "Region Hannover",
      "Region Hannover",
      "Provinzial Leben Hannover",
      true,
    ),
  ).toHaveAccessibleName(/1,67 %/);
  // Kusel gains indirect holdings as research expands.
  await choose("Kreissparkasse Kusel");
  const kusel = institutionId(atlas, "Kreissparkasse Kusel");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");
  const membership = atlas.graph.relationships.find(
    (r) => r.source === kusel && r.target === "svrp",
  );
  const membershipBp = membership?.bp ?? membership?.associationBp;
  if (membershipBp != null) {
    const quote = (membershipBp / 100).toLocaleString("de-DE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    await expect(
      await approachLine(
        page,
        "Kreissparkasse Kusel",
        "Kreissparkasse Kusel",
        "SVRP",
        true,
      ),
    ).toHaveAccessibleName(new RegExp(`(?:^|\\D)${quote} %(?:$|\\D)`));
  }
  // At the Helaba only a Treuhand differs, which counts at the Treugeber.
  await choose("Helaba");
  await expect(toggle).toHaveCount(1);
  await choose("Land Niedersachsen");
  await expect(toggle).toHaveAccessibleName("Ansicht: Vermögen");

  await renderHistoricalAtlas(page);
  await choose("NORD/LB");
  await expect(figure("Land Niedersachsen", "NORD/LB")).toHaveText("9,12 %");
  await expect(toggle).toBeEnabled();
});

test("Beim Zurückschalten und Verlassen steht jede Institution wieder an ihrem Platz", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, network, node } = parts(page);
  const standing = async () => [...(await places(page))];
  /** How much of the picture differs from the first call, in percent. */
  const changed = async () => {
    await settled(page);
    return network.locator("canvas").evaluateAll((all) => {
      const kept = window as unknown as { first?: Uint8ClampedArray[] };
      const now = all.map((canvas) => {
        const { width, height } = canvas as HTMLCanvasElement;
        return (canvas as HTMLCanvasElement)
          .getContext("2d")!
          .getImageData(0, 0, width, height).data;
      });
      kept.first ??= now;
      const shares = now.map((data, canvas) => {
        let other = 0;
        for (let i = 3; i < data.length; i += 4)
          if (Math.abs(data[i] - kept.first![canvas][i]) > 3) other++;
        return (400 * other) / data.length;
      });
      return Math.max(...shares);
    });
  };
  await page.evaluate(() => document.fonts.ready);
  const overview = await standing();
  expect(await changed()).toBe(0);
  await choose("Austria Beteiligung");
  await expect(node("Austria Beteiligung")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await changed()).toBeGreaterThan(5);
  await zoom(page, "in");
  const before = await standing();
  await show(page, "Vermögen");
  expect(await standing()).not.toEqual(before);
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Ansicht: Unmittelbar");
  await expect.poll(standing).toEqual(before);
  await show(page, "Vermögen");
  await wholeNet(page);
  await expect.poll(standing).toEqual(overview);
  // Only the light on the last selection is new.
  expect(await changed()).toBeLessThan(1);
});

for (const name of [
  "NORD/LB",
  "Land Baden-Württemberg",
  "L-Bank",
  "Austria Beteiligung",
  "Landessparkasse zu Oldenburg",
])
  test(`In dichten Netzen bleiben alle Zahlen und Institutionen erreichbar: ${name}`, async ({
    page,
  }) => {
    await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
    const { choose, lines, network } = parts(page);
    await choose(name);
    await show(page, "Vermögen");
    const expected = assets(name).lines;
    const count = await lines.count();
    if (!process.env.ATLAS_URL && count < expected) {
      const opening = await assetsOpening(page, name);
      expect(opening.cloud).toBeDefined();
      await proveHoldingsCloud(
        page,
        institutionId(atlas, name),
        { count, expected },
        { viaDirect: true },
      );
      return;
    }
    await expect(lines).toHaveCount(expected);
    // On a low screen part of the net lies below the window.
    await network.scrollIntoViewIfNeeded();
    for (const item of [
      ...(await lines.all()),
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
  });

// Each group and screen gets its own test, so that a growing net on a slow
// phone stays within the default timeout. The same names, sizes and views run.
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
  for (const screen of [0, 1, 2])
    test(`Namen überdecken keine Prozentwerte und bleiben mit ausgeblendeten Gliedern im Bild, ab ${names[0]}, Bildschirm ${screen + 1}`, async ({
      page,
    }, info) => {
      const sizes = info.project.use.hasTouch
        ? [
            [393, 852],
            [393, 660],
            [360, 740],
          ]
        : [
            [1400, 900],
            [1000, 700],
          ];
      test.skip(screen >= sizes.length, "Dritter Bildschirm nur am Handy");
      const [width, height] = sizes[screen];
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const { choose, node } = parts(page);
      await page.setViewportSize({ width, height });
      for (const name of names) {
        await choose(name);
        for (const sight of ["Unmittelbar", "Einfluss", "Vermögen"] as const) {
          await show(page, sight);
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
    });

test("Auf dem Handy steht die Ansicht am Knopf und der Hinweis am unteren Rand", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle } = parts(page);
  for (const width of [393, 360]) {
    await page.setViewportSize({ width, height: 852 });
    // The longest note.
    await choose("Deutsche Rück");
    // However many lines the note has, each stands on one line of its own at
    // the bottom of the net, inside the window. No name lies beneath.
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
      const names = await page
        .locator(".planet > span, .quote:not(.unlabeled)")
        .evaluateAll((all) =>
          all.map((el) => el.getBoundingClientRect().bottom),
        );
      let above = Math.max(...names);
      expect(net.y + net.height).toBeLessThanOrEqual(852);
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
      .getByText(assets("Deutsche Rück").without, { exact: true })
      .boundingBox())!;
    const network = (await page
      .getByRole("region", { name: "Beteiligungsnetz" })
      .boundingBox())!;
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.x + button.width).toBeLessThanOrEqual(width);
    await expect(toggle).toHaveText("Vermögen");
    // The note stands on one line at the bottom of the net, inside the window.
    expect(note.height).toBeLessThan(20);
    expect(note.x + note.width).toBeLessThanOrEqual(width);
    expect(note.y).toBeGreaterThan(network.y + network.height - 32);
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
  const { choose, node } = parts(page);
  await choose("SV Saar");
  // Influence changes nothing here, the next step does.
  await show(page, "Einfluss");
  const company = node("SRV Komplementär-GmbH");
  await expect(page.locator(".planet:not(.fade)")).not.toHaveCount(0);
  // Each frame of the way there is another picture.
  const frames = await sightButton(page).evaluate(async (button) => {
    const canvas =
      document.querySelectorAll<HTMLCanvasElement>(".viewport canvas")[1];
    const net = document.querySelector(".viewport")!;
    const frame = () => new Promise(requestAnimationFrame);
    (button as HTMLButtonElement).click();
    while (net.getAttribute("aria-busy") !== "true") await frame();
    const seen = new Set<string>();
    while (net.getAttribute("aria-busy") === "true") {
      seen.add(canvas.toDataURL());
      await frame();
    }
    return seen.size;
  });
  expect(frames).toBeGreaterThan(3);
  await settled(page);
  await expect(company).toBeInViewport();
  await expect(company).not.toHaveClass(/fade/);
});

test("Offene Summen nennen den belegten Teil, nicht belegte Beteiligungen sind gepunktet", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, figure, dash, node, panel } = parts(page);
  await choose("Land Baden-Württemberg");
  await show(page, "Vermögen");
  const share = figure("Land Baden-Württemberg", "LBBW");
  await expect(share).toHaveText("mindestens 26,88 %");
  await calculation(page, share);
  await expect(panel.locator(".open-step")).toContainText("Offene Stelle");
  await backToNet(page);
  await choose("SRV Beteiligungs-GmbH");
  // What the view has a line for is not without relationships there.
  await expect(node("SRV Beteiligungs-GmbH")).toHaveText(
    /^SRV\s?Beteiligungs-\s?GmbH$/,
  );
  await expect(figure("Land Saarland", "SRV Beteiligungs-GmbH")).toHaveText(
    "offen",
  );
  expect(await dash("Land Saarland", "SRV Beteiligungs-GmbH")).toBe("dotted");
  await page.getByRole("button", { name: "Hilfe", exact: true }).click();
  await expect(
    panel.getByText(/Gepunktet · zum Stichtag nicht belegt/),
  ).toBeVisible();
});

test("Ein nur teilweise erfasster Halter steht selbst da, der Rechenweg nennt den Teil dahinter", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, figure, figures, panel } = parts(page);
  await choose("Austria Beteiligung");
  await show(page, "Vermögen");
  await openAssetsNotes(page, "Austria Beteiligung");
  await expect(panel).toContainText("SVBW → LBBW");
  await expect(panel).toContainText(
    "Rechtliche Gesamtquote mit zugerechneten Anteilen: 40,53 %. Eigenes wirtschaftliches Eigentum: offen.",
  );
  await expect(
    panel.getByRole("button", { name: "Beziehung und Nachweise" }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(figures).toHaveCount(assets("Austria Beteiligung").figures);
  await expect(figure("SVBW", "Austria Beteiligung")).toHaveCount(0);
  await expect(figure("Stadt Stuttgart", "Austria Beteiligung")).toHaveText(
    "12,62 %",
  );
  await expect(
    figure("Landesbeteiligungen BW", "Austria Beteiligung"),
  ).toHaveText("10,36 %");
  const country = figure("Land Baden-Württemberg", "Austria Beteiligung");
  await expect(country).toHaveText("mindestens 49,99 %");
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
  const { choose, toggle, figure, panel } = parts(page);
  await choose("Helaba");
  await expect(figure("FIDES Beta", "Helaba")).toHaveText("4,11 %");
  await choose("FIDES Beta");
  await expect(
    figure("Sicherungsreserve der Landesbanken", "FIDES Beta"),
  ).toHaveCount(1);
  // Über die Helaba ist der DSGV e.V. mittelbar an der GLB beteiligt.
  await expect(toggle).toHaveCount(1);
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(
    sheet.getByRole("button", { name: /Beziehung zu .*Treuhand/ }).first(),
  ).toBeVisible();
  await expect(sheet).toContainText("DSGV e.V.");
  await sheet.getByRole("button", { name: "Schließen" }).click();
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
  // The way stands in the net and leads on to the calculation.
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
  const { choose, figure, dash, panel } = parts(page);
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
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  const shares = sheet.getByRole("region", { name: "Eigentümer" });
  await sheet
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await expect(shares.getByRole("listitem")).toHaveCount(2);
  await expect(
    shares.getByRole("button", { name: "Beziehung zu " + district }),
  ).toContainText("60,00 %");
  await expect(shares).not.toContainText(/Kapital(?!beteiligung)|€/);
  await sheet.getByRole("button", { name: "Zurück", exact: true }).click();
  await sheet.getByText("Mehr", { exact: true }).click();
  await expect(sheet).toContainText("Die Stimmen können davon abweichen");
  await sheet.getByRole("button", { name: "Schließen" }).click();

  await choose(district);
  await show(page, "Vermögen");
  const share = figure(district, bank);
  await expect(share).toHaveText("60,00 %");
  expect(await dash(district, bank)).toBe("dashed");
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

test("Beziehungsarten zählen vollständig für mittelbare Beteiligungen", async ({
  page,
}) => {
  await page.goto(url);
  const { choose, toggle, figure } = parts(page);
  await choose("Landkreis Lüneburg");
  await show(page, "Vermögen");
  const share = figure("Landkreis Lüneburg", "Sparkasse Lüneburg");
  await expect(share).toBeVisible();
  await expect(page.getByTitle("Beziehungen filtern")).toHaveCount(0);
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
  const sheet = page.getByRole("dialog", { name: "Datenblatt" });
  await sheet
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await expect(
    sheet.getByRole("button", { name: "Beziehung zu " + city }),
  ).toContainText("6/18 (33,33 %)");
  await sheet.getByRole("button", { name: "Schließen" }).click();
  await choose(city);
  await show(page, "Vermögen");
  await calculation(page, figure(city, "Sparkasse LeerWittmund"));
  const path = panel.getByRole("listitem", { name: /^Mittelbar/ });
  await expect(path).toContainText("6/18 (33,33 %)");
  await expect(path).toContainText("6/18 × 100 % ≈ 33,33 %");
});
