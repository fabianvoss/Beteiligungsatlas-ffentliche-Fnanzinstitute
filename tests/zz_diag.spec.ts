import { test } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = pathToFileURL("dist/index.html").href;

const variants: Record<string, string> = {
  base: "",
  "no-glint": ".glint{display:none!important}",
  "no-shadow": ".planet,.planet:before,.core{box-shadow:none!important}",
  "no-backdrop":
    "*,::backdrop{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}",
  "no-text-shadow": "*{text-shadow:none!important}",
  "no-planet-bg": ".planet{background:none!important}",
  "no-stage-bg": ".stage{background:#05101f!important}",
  "stage-hidden": "dialog ~ *, .stage{visibility:hidden!important}",
  "all-plain":
    "*,*:before,::backdrop{box-shadow:none!important;text-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background-image:none!important}",
};

for (const motion of ["no-preference", "reduce"] as const)
  test("diag " + motion, async ({ page }) => {
    test.setTimeout(150000);
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto(url);
    const search = page.getByRole("searchbox");
    const measure = (label: string) =>
      page
        .evaluate(async (variants) => {
          const frame = () => new Promise(requestAnimationFrame);
          const results: string[] = [];
          for (const [name, css] of Object.entries(variants)) {
            const style = document.head.appendChild(
              document.createElement("style"),
            );
            style.textContent = css;
            for (let i = 0; i < 3; i++) await frame();
            // Frames at rest.
            let start = performance.now(),
              n = 0;
            while (performance.now() - start < 1000) (await frame(), n++);
            const rest = (performance.now() - start) / n;
            // A change that repaints, then the two frames a click waits for.
            const toggle = document.querySelector<HTMLElement>(
              "dialog summary, .holdings button",
            );
            let change = 0;
            if (toggle) {
              start = performance.now();
              for (let i = 0; i < 4; i++) {
                toggle.click();
                await frame();
                await frame();
              }
              change = (performance.now() - start) / 4;
            }
            results.push(
              name + "=" + Math.round(rest) + "/" + Math.round(change),
            );
            style.remove();
          }
          return results.join(" ");
        }, variants)
        .then((r) => console.log("FRAME", motion, label, r));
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
