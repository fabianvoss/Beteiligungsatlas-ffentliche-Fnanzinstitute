import { expect, test } from "@playwright/test";
import { combinedStake, evidence, snapshotOf } from "./example.ts";
import { renderAtlas } from "./render.ts";
import { settled, show } from "./controls.ts";

const member = (source: string, value: string | null) => ({
  id: source + "-V",
  source,
  target: "V",
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const fixture = snapshotOf(
  [
    ["V", "T", "1/2"],
    ["B", "T", "1/2"],
  ],
  {
    relationships: [member("A", "2/5"), member("C", null)],
    institution: { V: { kind: "Verband" } },
    structure: { T: "vollständig" },
  },
);
test("Vermögen trennt den unbekannten Halterrest von der Rechtsquote", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  await renderAtlas(page, fixture, { associationEndpoints: "acyclic" });
  const search = page.getByRole("searchbox");
  await search.fill("T");
  await search.press("Enter");
  await settled(page);
  await show(page, "Vermögen");
  await settled(page);
  const map = page.getByRole("region", { name: "Beteiligungsnetz" });
  await map
    .getByRole("button", { name: /V → T.*Halter nicht bekannt/ })
    .click();
  await page.getByRole("button", { name: "Rechenweg" }).click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByText(/30,00 %.*unbekannte Halter/)).toBeVisible();
  await expect(panel.getByText(/60,00 %.*Verband/)).toBeVisible();
  await expect(
    panel.getByText("Gesondert: rechtlicher Beteiligungsweg"),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Schließen" }).click();
  await search.fill("V");
  await search.press("Enter");
  await settled(page);
  // The chosen calculated view persists when another institution is focused.
  const context = page.getByRole("button", { name: "Besondere Quoten" });
  await expect(context).toBeVisible();
  const note = await context.evaluate((button) => {
    const p = button.parentElement!;
    const b = button.getBoundingClientRect();
    const box = p.getBoundingClientRect();
    const inside = document.elementFromPoint(
      b.x + b.width / 2,
      b.y + b.height / 2,
    );
    // On a phone the note spans the map. Its background must not eat map hits.
    const outside =
      box.width > b.width + 10
        ? document.elementFromPoint(box.x + 3, box.y + box.height / 2)
        : null;
    return {
      height: box.height,
      pointerEvents: getComputedStyle(p).pointerEvents,
      actualHit: button.contains(inside),
      backgroundHit: outside !== null && p.contains(outside),
    };
  });
  expect(note.height).toBeLessThanOrEqual(28);
  expect(note.pointerEvents).toBe("none");
  expect(note.actualHit).toBe(true);
  expect(note.backgroundHit).toBe(false);
  await context.click();
  await expect(panel.getByText(/60,00 %.*Halter/)).toBeVisible();
});

test("Gemeldete Gruppenquote ist kein eigener wirtschaftlicher Anteil", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  const grouped = snapshotOf(
    [
      ["G", "D", "1/1"],
      ["D", "T", "20"],
      ["C", "T", "60"],
    ],
    {
      relationships: [
        {
          ...combinedStake("G", "T", 4000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: { D: "vollständig", T: "vollständig" },
      institution: { T: { kind: "Bank" } },
    },
  );
  const proof = [
    { source: "register", location: "Tabelle 1 · bestätigte Zuordnung" },
  ];
  await renderAtlas(page, grouped, {
    associationEndpoints: "cycles",
    influenceCycles: true,
    influenceAttributions: [
      { id: "G-T", kind: "group-capital-proxy", evidence: proof },
    ],
  });
  const search = page.getByRole("searchbox");
  await search.fill("T");
  await search.press("Enter");
  await settled(page);
  await show(page, "Einfluss");
  const map = page.getByRole("region", { name: "Beteiligungsnetz" });
  await expect(
    map.getByRole("button", { name: /G → T.*40,00 %/ }),
  ).toBeVisible();
  await map.getByRole("button", { name: /G → T.*40,00 %/ }).click();
  await page.getByRole("button", { name: "Rechenweg" }).click();
  const panel = page.getByRole("dialog");
  await expect(
    panel.getByText(/Gruppen-Kapitalquote als Anhaltspunkt für Einfluss/),
  ).toBeVisible();
  await expect(
    panel.getByText(/Bereits enthalten, nicht nochmals addiert: D → T/),
  ).toBeVisible();
  await expect(
    panel.getByRole("link", {
      name: /Testregister · Tabelle 1 · bestätigte Zuordnung/,
    }),
  ).toBeVisible();
});
test("Rechtliche Gesamtquote wird neben, nicht im Vermögensnetz dargestellt", async ({
  page,
}) => {
  test.skip(!!process.env.ATLAS_URL, "Nur synthetische Daten");
  const separate = snapshotOf([["C", "T", "60/100"]], {
    relationships: [
      member("A", "2/5"),
      member("U", null),
      {
        id: "V-T",
        source: "V",
        target: "T",
        role: { value: "Trägerschaft", evidence },
        capital: { value: "40", evidence },
        combined: { value: "zugerechnete Anteile", evidence },
      },
    ],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    structure: { T: "vollständig" },
  });
  await renderAtlas(page, separate, {
    associationEndpoints: "acyclic",
    nonDivisibleAttributed: ["V-T"],
    influenceAttributions: [
      {
        id: "V-T",
        kind: "statutory-voting",
        evidence: [
          { source: "register", location: "Tabelle 1 · bestätigte Zuordnung" },
        ],
      },
    ],
  });
  const search = page.getByRole("searchbox");
  await search.fill("T");
  await search.press("Enter");
  await settled(page);
  await show(page, "Vermögen");
  const map = page.getByRole("region", { name: "Beteiligungsnetz" });
  await expect(map.getByRole("button", { name: /V → T/ })).toHaveCount(0);
  const context = page.getByRole("button", { name: "Besondere Quoten" });
  await expect(context).toBeVisible();
  const note = await context.evaluate((button) => {
    const p = button.parentElement!;
    const b = button.getBoundingClientRect();
    const box = p.getBoundingClientRect();
    const inside = document.elementFromPoint(
      b.x + b.width / 2,
      b.y + b.height / 2,
    );
    // On a phone the note spans the map. Its background must not eat map hits.
    const outside =
      box.width > b.width + 10
        ? document.elementFromPoint(box.x + 3, box.y + box.height / 2)
        : null;
    return {
      height: box.height,
      pointerEvents: getComputedStyle(p).pointerEvents,
      actualHit: button.contains(inside),
      backgroundHit: outside !== null && p.contains(outside),
    };
  });
  expect(note.height).toBeLessThanOrEqual(28);
  expect(note.pointerEvents).toBe("none");
  expect(note.actualHit).toBe(true);
  expect(note.backgroundHit).toBe(false);
  await context.click();
  const panel = page.getByRole("dialog");
  await expect(
    panel.getByText(
      /Rechtliche Gesamtquote mit zugerechneten Anteilen: 40,00 %/,
    ),
  ).toBeVisible();
  await expect(
    panel.getByText(/Eigenes wirtschaftliches Eigentum: offen/),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Beziehung und Nachweise" }),
  ).toBeVisible();
});
