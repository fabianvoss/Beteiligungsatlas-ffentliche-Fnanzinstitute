import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { figureFont, nameFont } from "../src/lettering.ts";
import { choose, net, settled, title } from "./controls.ts";

declare global {
  interface Window {
    startupFonts: {
      requests: { font: string; children: number | undefined }[];
      finish(): void;
    };
  }
}

test("Die Karte öffnet trotz ausstehender Schrift und bleibt nach deren Fehler bedienbar", async ({
  page,
}) => {
  // Hold just the first two font requests. Later requests from Picture can
  // still load the real embedded font and exercise the usual remeasurement.
  await page.addInitScript(() => {
    const load = document.fonts.load.bind(document.fonts);
    const reject: (() => void)[] = [];
    window.startupFonts = {
      requests: [],
      finish: () => reject.forEach((f) => f()),
    };
    document.fonts.load = (font, text) => {
      if (window.startupFonts.requests.length >= 2) return load(font, text);
      window.startupFonts.requests.push({
        font,
        children: document.getElementById("root")?.childElementCount,
      });
      return new Promise<FontFace[]>((_, fail) =>
        reject.push(() => fail(Error("Test: Schrift nicht verfügbar"))),
      );
    };
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await expect(title(page)).toHaveText("Beziehungsnetz");
  await settled(page);
  expect(await page.evaluate(() => window.startupFonts.requests)).toEqual([
    { font: nameFont, children: 0 },
    { font: figureFont, children: 0 },
  ]);
  // The pending startup load was not needed for a real map selection.
  await choose(page, "NORD/LB");
  const selected = net(page).getByRole("button", {
    name: "NORD/LB",
    exact: true,
  });
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.startupFonts.finish());
  await settled(page);
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await expect(title(page)).toHaveText("NORD/LB");
  expect(errors).toEqual([]);
});
