import { test } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = pathToFileURL("dist/index.html").href;
const variants: Record<string, string> = {
  base: "",
  "no-shadow": ".planet,.planet:before{box-shadow:none!important}",
  layers: ".moving .planet,.moving .quote{will-change:transform}",
  "no-glint": ".glint{display:none!important}",
  "no-path-transition": ".moving .edge path{transition:none!important}",
};

test("diag motion", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto(url);
  await page.getByRole("searchbox").fill("SV Saar");
  await page.getByRole("searchbox").press("Enter");
  await page.waitForTimeout(1500);
  for (const [label, css] of Object.entries(variants)) {
    const style = await page.addStyleTag({ content: css || "a{}" });
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(700);
      console.log(
        "MOTION",
        label,
        await page.evaluate(async () => {
          const el = document.querySelector<HTMLElement>(
            '[aria-label="SRV Komplementär-GmbH"]',
          )!;
          const start = performance.now();
          const seen: string[] = [];
          document.querySelector<HTMLElement>(".holdings button")!.click();
          seen.push("click " + Math.round(performance.now() - start));
          while (performance.now() - start < 1200) {
            await new Promise(requestAnimationFrame);
            seen.push(
              Math.round(performance.now() - start) +
                ":" +
                Math.round(el.getBoundingClientRect().x),
            );
          }
          return seen.slice(0, 8).join(" ");
        }),
      );
    }
    await style.evaluate((el) => (el as Element).remove());
  }
});
