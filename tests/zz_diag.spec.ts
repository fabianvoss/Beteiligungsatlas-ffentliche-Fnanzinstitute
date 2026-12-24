import { test } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = pathToFileURL("dist/index.html").href;

test("diag frames", async ({ page }) => {
  await page.goto(url);
  for (const name of ["NORD/LB", "SVN"]) {
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("searchbox").press("Enter");
    await page.waitForTimeout(1500);
    console.log(
      "FRAME",
      name,
      await page.evaluate(async () => {
        const frame = () => new Promise(requestAnimationFrame);
        const start = performance.now();
        let n = 0;
        while (performance.now() - start < 2500) (await frame(), n++);
        return Math.round((performance.now() - start) / n);
      }),
    );
  }
});

test("diag fonts", async ({ page }) => {
  const source = (await import("node:fs")).readFileSync(
    "node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
  );
  for (const delay of [0, 50, 300, 1500, 4000]) {
    let deliver = () => {};
    const drawn = new Promise<void>((resolve) => (deliver = resolve));
    await page.route("https://schrift.test/**", async (route) => {
      await drawn;
      await route.fulfill({
        body: source,
        contentType: "font/woff2",
        headers: { "access-control-allow-origin": "*" },
      });
    });
    await page.goto("about:blank");
    await page.setContent(
      `<style>@font-face{font-family:Plex;src:url(https://schrift.test/${delay}.woff2);font-display:swap}p{font:500 12px Plex}</style><p>Text</p>`,
    );
    await page.waitForTimeout(delay);
    await page.evaluate(() => {
      const font = "500 12px Plex, Arial, sans-serif";
      const log: unknown[] = ((window as any).log = []);
      const note = (what: string) =>
        log.push([
          what,
          Math.round(performance.now()),
          document.fonts.check(font),
          document.fonts.status,
          [...document.fonts].map((f) => f.status).join(),
        ]);
      note("start");
      document.fonts.addEventListener("loadingdone", () => note("done"));
      document.fonts.load(font).then(
        (f) => note("load " + f.length),
        () => note("failed"),
      );
    });
    await page.waitForTimeout(500);
    await page.evaluate(() =>
      (window as any).log.push(["deliver", Math.round(performance.now())]),
    );
    deliver();
    await page.waitForTimeout(1500);
    console.log(
      "FONTS",
      delay,
      JSON.stringify(await page.evaluate(() => (window as any).log)),
    );
    await page.unroute("https://schrift.test/**");
  }
});
