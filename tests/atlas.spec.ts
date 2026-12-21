import { test, expect, type Locator } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("Suche, Trägerschaft, Originalbelege und Niedersachsen", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith("http")) requests.push(req.url());
  });
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog");
  for (const term of ["NORD/LB", "Norddeutsche Landesbank"]) {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    await expect(panel).toContainText("Magdeburg");
    await expect(panel).toContainText("Anstalt des öffentlichen Rechts");
    await expect(panel).toContainText("Geschäftsbank");
    await expect(panel).toContainText("Staatsvertrag");
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
  await page
    .getByRole("button", { name: "Kapitalstruktur", exact: true })
    .click();
  const table = page.getByRole("table");
  await expect(table).toContainText("3.182.164.975,31");
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    await table.getByRole("button", { name, exact: true }).click();
    await expect(panel).toContainText(name);
    await expect(panel).toContainText("§ 2 Abs. 1");
    await expect(panel).toContainText("§ 3 Abs. 1");
    await expect(panel.getByRole("link").first()).toHaveAttribute(
      "href",
      /Satzung.pdf/,
    );
    if (name.startsWith("FIDES"))
      await expect(panel).toContainText(
        "Weisungsrechte und weitere Vertragsinhalte sind nicht belegt",
      );
    await page.keyboard.press("Escape");
  }
  await page.getByRole("button", { name: "Zusammengefasst" }).click();
  await expect(table).toContainText("58,11 %");
  await expect(table).not.toContainText("HanBG");
  await expect(table).toContainText("3.182.164.975,31");
  await table.getByRole("button", { name: "Niedersachsen gesamt" }).click();
  await expect(panel).toContainText("9,12 %");
  await expect(panel).toContainText("48,99 %");
  await expect(panel).toContainText("1.849.164.975,90");
  await expect(
    panel.getByRole("link", { name: /Geschäftsbericht/i }),
  ).toHaveAttribute("href", /#page=14/);
  await expect(panel).toContainText("Anm. 1–9");
  for (let i = 1; i <= 9; i++)
    await expect(
      panel.getByText(new RegExp("^Anm\\. " + i + "(?:$| ·)")),
    ).toBeVisible();
  await expect(panel).toContainText("Sparkassenverband Niedersachsen");
  await expect(panel).toContainText("Stand: 20. Juni 2025");
  await expect(panel).toContainText("(HanBG): 48,99 Prozent");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Einzeln" }).click();
  await expect(table).toContainText("48,99 %");
  await expect(
    page.getByText("NORD/LB und unmittelbare Träger", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (!process.env.ATLAS_URL) expect(requests).toEqual([]);
});

test("Das Netz zeigt alle gerichteten Kapitalbeteiligungen und behält die Gruppierung beim Ansichtswechsel", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const dialog = page.getByRole("dialog");
  await expect(graph).toBeVisible();
  const links = graph.getByRole("button", { name: /→ NORD\/LB/ });
  await expect(links).toHaveCount(8);
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", {
      name: new RegExp("^" + name + " →"),
    });
    await expect(node).toBeInViewport({ ratio: 0.99 });
    await node.click({ timeout: 3000 });
    await expect(dialog).toContainText(name);
    await expect(dialog).toContainText("Stammkapital");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
  await graph.getByRole("button", { name: "NORD/LB", exact: true }).click();
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(dialog).toContainText("Magdeburg");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Zusammengefasst" }).click();
  await expect(links).toHaveCount(8);
  const summary = page.getByRole("button", {
    name: /Niedersachsen gesamt.*58,11/,
  });
  await expect(summary).toBeVisible();
  await summary.click();
  await expect(dialog).toContainText("1.849.164.975,90");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Vergrößern" }).click();
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", { name, exact: true });
    await node.click();
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(summary).toBeVisible();
    await page.getByRole("button", { name: "Gesamtansicht" }).click();
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("searchbox").press("Enter");
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Gesamtansicht" }).click();
  }
  await page
    .getByRole("button", { name: "Kapitalstruktur", exact: true })
    .click();
  await expect(page.getByRole("table")).toContainText("58,11 %");
  await page.getByRole("button", { name: "Netzwerk", exact: true }).click();
  await expect(links).toHaveCount(8);
  await expect(summary).toBeVisible();
});

test("Ohne Suche vom Land über die NORD/LB zur HanBG und zurück", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = (name: string) =>
    graph.getByRole("button", { name, exact: true });
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const panel = page.getByRole("dialog");
  await expect(preview).toHaveCount(0);
  const land = node("Land Niedersachsen");
  await expect(land).toBeInViewport();
  async function position(node: Locator) {
    const box = (await node.boundingBox())!;
    const viewport = (await graph.boundingBox())!;
    return [
      box.x + box.width / 2 - viewport.x - viewport.width / 2,
      box.y + box.height / 2 - viewport.y - viewport.height / 2,
    ].map((value) => Math.round(value) || 0);
  }
  const start = await position(land);
  await land.click();
  await expect(preview).toContainText("Land Niedersachsen");
  const bank = node("NORD/LB");
  await bank.click();
  await expect(preview).toContainText("NORD/LB");
  await expect(
    graph.getByRole("button", { name: /Land Niedersachsen → NORD\/LB/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  const hanbg = node("HanBG");
  await hanbg.hover();
  const previous = await position(hanbg);
  await hanbg.click();
  await expect(preview).toContainText("HanBG");
  await expect(panel).toHaveCount(0);
  await expect(
    graph.getByRole("button", { name: /HanBG → NORD\/LB/ }),
  ).toBeVisible();
  await hanbg.hover();
  await expect.poll(() => position(hanbg)).toEqual([0, 0]);
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Hannoversche Beteiligungsgesellschaft");
  await expect(
    panel.getByRole("heading", { name: "HanBG", exact: true }),
  ).toBeVisible();
  await expect(panel).toContainText("Gesellschaft");
  await expect(panel).toContainText("§ 3 Abs. 1");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(preview).toContainText("HanBG");
  expect(await position(hanbg)).toEqual([0, 0]);
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(preview).toContainText("NORD/LB");
  await expect.poll(() => position(hanbg)).toEqual(previous);
  await page.getByRole("button", { name: "Gesamtansicht" }).click();
  await expect(preview).toHaveCount(0);
  await expect.poll(() => position(land)).toEqual(start);
});

test("Verschieben und Zoomen per Maus und Touch mit Rückkehr zur Gesamtansicht", async ({
  page,
}, info) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = graph.getByRole("button", { name: "NORD/LB", exact: true });
  await expect(node).toBeVisible();
  const box = (await graph.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const offset = async () => {
    const rect = (await node.boundingBox())!;
    return Math.round(rect.x + rect.width / 2 - x) || 0;
  };
  const mobile = info.project.name === "Mobil";
  if (mobile) {
    const session = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      ...xs: number[]
    ) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: xs.map((x, id) => ({ x, y, id })),
      });
    await touch("touchStart", x - 80);
    await touch("touchMove", x - 40);
    await touch("touchEnd");
    await expect.poll(offset).toBe(40);
    await touch("touchStart", x - 100, x + 100);
    await touch("touchMove", x - 45, x + 45);
    await touch("touchEnd");
  } else {
    await page.mouse.move(x - 100, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y);
    await page.mouse.up();
    await expect.poll(offset).toBe(40);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 480);
  }
  await expect(graph.getByText("48,99 %")).toHaveCount(0);
  await expect(graph.getByText("HanBG", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const reset = page.getByRole("button", { name: "Gesamtansicht" });
  if (mobile) await reset.tap();
  else await reset.click();
  await expect(graph.getByText("48,99 %")).toBeVisible();
  await expect.poll(offset).toBe(0);
  if (mobile) {
    await node.tap();
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toContainText("NORD/LB");
  }
});

test("Alle Institutionen erscheinen gleich groß und ohne Vorauswahl", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const institutions = graph.locator('button[aria-pressed="false"]');
  await expect(institutions).toHaveCount(9);
  const sizes = () =>
    institutions.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { width, height } = button.getBoundingClientRect();
        const symbol = button.firstElementChild!.getBoundingClientRect();
        return [width, height, symbol.width, symbol.height].map(Math.round);
      }),
    );
  const detail = await sizes();
  for (const size of detail) expect(size).toEqual(detail[0]);
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await expect(graph.getByText("NORD/LB", { exact: true })).toHaveCount(0);
  const lights = await sizes();
  expect(lights[0][0]).toBeLessThan(detail[0][0]);
  for (const size of lights) expect(size).toEqual(lights[0]);
  await page.getByRole("searchbox").press("Enter");
  await expect(institutions).toHaveCount(9);
  await expect(page).toHaveTitle(
    "Beteiligungsatlas öffentlicher Finanzinstitute",
  );
});
