import { test } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = pathToFileURL("dist/index.html").href;
const variants: Record<string, string> = {
  now: "",
  before:
    ".links{will-change:auto!important;contain:none!important}.glint{animation-play-state:running!important}",
  "no-glint": ".glint{display:none!important}",
};

test("diag frames", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto(url);
  const search = page.getByRole("searchbox");
  const measure = async (label: string) => {
    for (const [name, css] of Object.entries(variants)) {
      const ms = await page.evaluate(async (css) => {
        const style = document.head.appendChild(
          document.createElement("style"),
        );
        style.textContent = css;
        const frame = () => new Promise(requestAnimationFrame);
        for (let i = 0; i < 3; i++) await frame();
        const start = performance.now();
        let n = 0;
        while (performance.now() - start < 2000) (await frame(), n++);
        style.remove();
        return Math.round((performance.now() - start) / n);
      }, css);
      console.log("FRAME", label, name, ms);
    }
  };
  for (const name of ["NORD/LB", "SVN"]) {
    await search.fill(name);
    await search.press("Enter");
    await page.waitForTimeout(1500);
    await measure(name);
  }
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await page.waitForTimeout(1500);
  await measure("dialog");
});
