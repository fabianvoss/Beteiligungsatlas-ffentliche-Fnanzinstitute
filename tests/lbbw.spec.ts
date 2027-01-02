import { test, expect } from "@playwright/test";
import { settled, zoom } from "./controls.ts";
import { holdingsNativeUrl } from "./holdings-native.ts";
import type {} from "./holdings-native-entry.ts";
import { recordedLines } from "../src/surroundings.ts";
import { atlas } from "../src/model.ts";
import { pathToFileURL } from "node:url";

test("Dieselbe sächsische Sparkasse ist über Mitgliedschaft und Zentralbankfunktion auffindbar", async ({
  page,
}, info) => {
  await page.goto(process.env.ATLAS_URL || (await holdingsNativeUrl()));
  const network = page.getByRole("region", { name: "Beteiligungsnetz" });
  const search = page.getByRole("searchbox");
  const show = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
  };
  const sparkasse = network.getByRole("button", {
    name: "Sparkasse Leipzig",
    exact: true,
  });
  const membership = network.getByRole("button", {
    name: "Sparkasse Leipzig → OSV · Mitgliedschaft",
    exact: true,
  });
  const centralBank = network.getByRole("button", {
    name: "LBBW → Sparkasse Leipzig · Zentralbankfunktion",
    exact: true,
  });
  await show("Ostdeutscher Sparkassenverband");
  await expect(sparkasse).toBeVisible();
  await settled(page);
  if (process.env.ATLAS_URL || (await membership.count())) {
    await expect(membership).toBeVisible();
  } else {
    // At this particular dense opening the DOM omits the individual line
    // target. Its actual stroke must remain, with an exact reachable hit.
    const expected = recordedLines(atlas.graph).find(
      (l) => l.name === "Sparkasse Leipzig → OSV · Mitgliedschaft",
    )!;
    expect(expected).toBeDefined();
    const opening = await page.evaluate(() => window.holdingsObserved());
    expect(opening.focus).toBe(expected.target);
    const line = opening.evidence.lines.find((l) => l.id === expected.id);
    expect(line?.painted).toBe(true);
    expect(
      line?.hit ||
        (line?.hitBlockers?.length &&
          line.hitBlockers.every(
            (blocker) =>
              blocker !== "no target" &&
              blocker !== "unstable target" &&
              blocker !== "line:" + expected.id,
          )),
    ).toBeTruthy();
    expect(
      opening.evidence.members.find((m) => m.id === expected.source)?.painted,
    ).toBe(true);
    // The independently observed line witness is valid even when there is
    // no overlay button. Convert the observed frame coordinate to CSS pixels,
    // and require the actual browser target to be the map (not another button).
    const physicalPoint = async (frame: typeof opening) => {
      expect(frame.focus).toBe(expected.target);
      const witness = frame.evidence.lines.find((l) => l.id === expected.id);
      if (!witness?.painted || !witness.hit || !witness.at) return undefined;
      return network.evaluate(
        (el, { at, screen, zone, name }) => {
          const canvas = el.querySelector("canvas")!.getBoundingClientRect();
          if (canvas.x !== zone.x || canvas.y !== zone.y) return undefined;
          const x = canvas.x + (at.x * canvas.width) / screen.width;
          const y = canvas.y + (at.y * canvas.height) / screen.height;
          if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight)
            return undefined;
          const top = document.elementFromPoint(x, y);
          const button = top?.closest("button");
          if (
            !el.contains(top) ||
            (button && button.getAttribute("aria-label") !== name)
          )
            return undefined;
          return { x, y };
        },
        {
          at: witness.at,
          screen: frame.screen,
          zone: frame.zone,
          name: expected.name,
        },
      );
    };
    let near = opening;
    let point = await physicalPoint(near);
    const poses = [];
    for (let i = 0; i < 5 && !point; i++) {
      const current = near.lines.find((l) => l.id === expected.id)!;
      expect(current).toBeDefined();
      const x = near.zone.x + Math.round((current.from.x + current.to.x) / 2);
      const y = near.zone.y + Math.round((current.from.y + current.to.y) / 2);
      await zoom(page, "in", { x, y });
      await settled(page);
      near = await page.evaluate(() => window.holdingsObserved());
      poses.push(near);
      point = await physicalPoint(near);
    }
    await test.info().attach("OSV membership opening and near exact witness", {
      body: JSON.stringify({ expected, opening, poses, point }),
      contentType: "application/json",
    });
    const witness = near.evidence.lines.find((l) => l.id === expected.id);
    expect(witness?.painted && witness.hit).toBe(true);
    expect(
      point,
      "Tatsächlich sichtbarer und genau treffbarer Linienpunkt",
    ).toBeDefined();
    if (info.project.use.hasTouch)
      await page.touchscreen.tap(point!.x, point!.y);
    else await page.mouse.click(point!.x, point!.y);
    const dialog = page.getByRole("dialog");
    const heading = dialog.getByRole("heading", { level: 2 });
    await expect(
      heading.getByRole("button", { name: "Sparkasse Leipzig", exact: true }),
    ).toBeVisible();
    await expect(
      heading.getByRole("button", { name: "OSV", exact: true }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Besonderheiten" }).click();
    await expect(dialog).toContainText("Mitgliedschaft");
    await dialog.getByText("Nachweise zur Mitgliedschaft").click();
    await expect(dialog).toContainText("Die Mitgliedssparkassen des OSV");
    await expect(dialog).not.toContainText("Kapitalquote");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
  await show("Landesbank Baden-Württemberg");
  await expect(sparkasse).toBeVisible();
  await expect(centralBank).toBeVisible();
  await show("Sparkasse Leipzig");
  await expect(membership).toBeVisible();
  await expect(centralBank).toBeVisible();
  const dialog = page.getByRole("dialog");
  for (const [edge, source, kind] of [
    [membership, "Die Mitgliedssparkassen des OSV", "Mitgliedschaft"],
    [centralBank, "§ 4 Abs. 4", "Zentralbankfunktion"],
  ] as const) {
    await edge.click();
    await dialog.getByRole("button", { name: "Besonderheiten" }).click();
    await expect(dialog).toContainText(kind);
    await dialog.getByText("Nachweise zur " + kind).click();
    await expect(dialog).toContainText(source);
    await expect(dialog).not.toContainText("Kapitalquote");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
});

test("LBBW hat vier satzungsmäßige Trägerpositionen und gesondert auffindbare unselbstständige Einheiten", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const dialog = page.getByRole("dialog", { name: "Datenblatt" });
  const detail = page.getByRole("dialog", { name: "Detailansicht" });
  const open = async (term: string) => {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
  };
  await open("Landesbank Baden-Württemberg");
  await expect(dialog).toContainText(
    "Stuttgart, Karlsruhe, Mannheim und Mainz",
  );
  const table = dialog.getByRole("region", { name: "Eigentümer" });
  await dialog.getByText("Mehr", { exact: true }).click();
  await expect(
    dialog.getByText("3.483.912.867,65 €", { exact: true }),
  ).toBeVisible();
  await expect(table.getByRole("listitem")).toHaveCount(4);
  for (const [holder, amount] of [
    ["SVBW", "1.412.173.351,77 €"],
    ["Land Baden-Württemberg", "870.573.351,77 €"],
    ["Stadt Stuttgart", "659.566.164,11 €"],
    ["Landesbeteiligungen BW", "541.600.000,00 €"],
  ])
    await expect(
      table.getByRole("listitem").filter({ hasText: holder }),
    ).toContainText(amount);
  await dialog.getByRole("button", { name: "Schließen" }).click();
  for (const [unit, section] of [
    ["BW-Bank", "§ 4 Abs. 8"],
    ["Berlin Hyp", "§ 4 Abs. 9"],
  ]) {
    await open(unit);
    await expect(dialog).toContainText("Unselbstständige Einheit");
    await expect(dialog).toContainText(
      "Rechtlich unselbstständige Anstalt des öffentlichen Rechts innerhalb der LBBW",
    );
    await dialog.getByText("Mehr", { exact: true }).click();
    await expect(
      dialog.getByRole("region", { name: "Eigentümer" }).getByRole("listitem"),
    ).toHaveCount(0);
    await dialog.getByRole("button", { name: "Beziehung zu LBBW" }).click();
    await expect(detail).toContainText(
      `${unit} gehört organisatorisch zu LBBW.`,
    );
    await detail.getByRole("button", { name: "Besonderheiten" }).click();
    await expect(detail).toContainText(
      "Eine unselbstständige Einheit gehört zu einem Rechtsträger. Die organisatorische Zuordnung begründet keine Kapitalbeteiligung.",
    );
    await detail.getByText("Nachweise zur organisatorischen Zuordnung").click();
    await expect(detail).toContainText(section);
    await detail.getByRole("button", { name: "Schließen" }).click();
  }
  await open("Landeskreditbank Baden-Württemberg");
  await dialog.getByText("Mehr", { exact: true }).click();
  await expect(
    dialog.getByRole("term").filter({ hasText: /^Grundkapital$/ }),
  ).toBeVisible();
  await dialog
    .getByRole("button", { name: "Alle Eigentümer als Liste" })
    .click();
  await expect(table).toContainText("250.000.000,00 €");
});
