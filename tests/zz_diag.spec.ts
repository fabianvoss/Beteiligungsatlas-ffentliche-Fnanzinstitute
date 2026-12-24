import { test } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = pathToFileURL("dist/index.html").href;

test("diag frames", async ({ page }) => {
  await page.goto(url);
  const frames = (label: string, css = "") =>
    page
      .evaluate(async (css) => {
        const style = document.head.appendChild(
          document.createElement("style"),
        );
        style.textContent = css;
        const frame = () => new Promise(requestAnimationFrame);
        for (let i = 0; i < 5; i++) await frame();
        const start = performance.now();
        for (let i = 0; i < 20; i++) await frame();
        const ms = (performance.now() - start) / 20;
        style.remove();
        return Math.round(ms);
      }, css)
      .then((ms) => console.log("FRAME", label, ms));
  const all = async (where: string) => {
    await frames(where);
    await frames(where + " no-glint", ".glint{display:none!important}");
    await frames(
      where + " no-backdrop",
      "*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}",
    );
    await frames(where + " no-shadow", "*{box-shadow:none!important}");
  };
  await all("overview");
  await page.getByRole("searchbox").fill("NORD/LB");
  await page.getByRole("searchbox").press("Enter");
  await all("focus");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await all("dialog");
});

test("diag ring", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.getByRole("searchbox").fill("SVN");
  await page.getByRole("searchbox").press("Enter");
  await page.waitForTimeout(1000);
  console.log(
    "RING",
    JSON.stringify(
      await page.evaluate(() => {
        const box = (el: Element) => {
          const b = el.getBoundingClientRect();
          return [b.x, b.y, b.width, b.height].map(Math.round);
        };
        return {
          inner: [innerWidth, innerHeight, scrollX, scrollY],
          visual: [visualViewport!.width, visualViewport!.height],
          doc: document.documentElement.scrollHeight,
          net: box(document.querySelector(".viewport")!),
          symbols: [...document.querySelectorAll(".planet:not(.fade)")]
            .slice(0, 12)
            .map((el) => [el.getAttribute("aria-label"), ...box(el)]),
        };
      }),
    ),
  );
});

test("diag motion", async ({ page }) => {
  await page.goto(url);
  await page.getByRole("searchbox").fill("SV Saar");
  await page.getByRole("searchbox").press("Enter");
  const company = page
    .getByRole("region", { name: "Beteiligungsnetz" })
    .getByRole("button", { name: "SRV Komplementär-GmbH", exact: true });
  await company.waitFor({ state: "attached" });
  await page.waitForTimeout(2000);
  console.log(
    "MOTION",
    await company.evaluate(async (el) => {
      const seen: unknown[] = [];
      const start = performance.now();
      const note = () =>
        seen.push([
          Math.round(performance.now() - start),
          Math.round(el.getBoundingClientRect().x),
          el.getAnimations().length,
          el.isConnected,
        ]);
      el.addEventListener("transitionrun", (e) =>
        seen.push(["run", (e as TransitionEvent).propertyName]),
      );
      note();
      document.querySelector<HTMLElement>(".holdings button")!.click();
      note();
      while (performance.now() - start < 1500) {
        await new Promise(requestAnimationFrame);
        note();
      }
      return JSON.stringify(seen.slice(0, 60));
    }),
  );
});

test("diag desktop size", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.getByRole("searchbox").fill("SVN");
  await page.getByRole("searchbox").press("Enter");
  await page.waitForTimeout(1500);
  console.log(
    "WIDE",
    JSON.stringify(
      await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            ".planet:not(.fade) > span:not(.map-tooltip), .quote:not(.unlabeled)",
          ),
        ]
          .map((el) => {
            const b = el.getBoundingClientRect();
            return [
              el.textContent,
              ...[b.x, b.y, b.width, b.height].map(Math.round),
              el.offsetWidth,
              el.offsetHeight,
            ];
          })
          .filter((row) => /Weser|14,43/.test(String(row[0]))),
      ),
    ),
  );
});
