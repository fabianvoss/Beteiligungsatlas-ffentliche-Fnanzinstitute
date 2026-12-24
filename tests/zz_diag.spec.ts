import { test } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = pathToFileURL("dist/index.html").href;
const variants: Record<string, string> = {
  base: "",
  "no-listed-inset": ".space .planet.listed{box-shadow:none!important}",
  "no-planet-shadow": ".planet,.planet:before{box-shadow:none!important}",
  "no-text-shadow": "*{text-shadow:none!important}",
  "no-backdrop":
    "*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}",
  "no-stage": ".stage{background:#05101f!important}",
  "no-tint-bg": ".planet{background:#0c0e1b!important}",
};

test("diag clicks", async ({ page }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  const toggle = page.getByRole("button", {
    name: "Mittelbare Beteiligungen anzeigen",
  });
  for (const name of ["SVN", "Land Niedersachsen"]) {
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("searchbox").press("Enter");
    await page.waitForTimeout(1000);
    for (const [label, css] of Object.entries(variants)) {
      const style = await page.addStyleTag({ content: css || "a{}" });
      let script = 0,
        start = Date.now();
      for (let i = 0; i < 4; i++) await toggle.click();
      const click = (Date.now() - start) / 4;
      script = await page.evaluate(async () => {
        const button = document.querySelector<HTMLElement>(
          "button[aria-pressed][aria-describedby], .holdings button",
        )!;
        const start = performance.now();
        for (let i = 0; i < 4; i++) {
          button.click();
          await new Promise((r) => setTimeout(r));
          document.body.getBoundingClientRect();
        }
        return (performance.now() - start) / 4;
      });
      console.log("CLICK", name, label, Math.round(click), Math.round(script));
      await style.evaluate((el) => (el as Element).remove());
    }
  }
});
