import { test } from "@playwright/test";
import { pathToFileURL } from "node:url";

const url = pathToFileURL("dist/index.html").href;

test("diag frames", async ({ page }) => {
  test.setTimeout(150000);
  await page.goto(url);
  await page.getByRole("searchbox").fill("NORD/LB");
  await page.getByRole("searchbox").press("Enter");
  await page.waitForTimeout(1500);
  const variants: Record<string, string> = {
    base: "",
    "no-glint": ".glint{display:none!important}",
    "links-will-change": ".links{will-change:transform}",
    "links-translateZ": ".links{transform:translateZ(0)}",
    "links-contain": ".links{contain:paint;will-change:transform}",
    "glint-will-change": ".glint{will-change:stroke-dashoffset,opacity}",
    "glint-no-opacity":
      ".glint{animation-name:t2!important}@keyframes t2{to{stroke-dashoffset:-98}}",
    "glint-steps": ".glint{animation-timing-function:steps(20)!important}",
    "one-glint": ".edge:not(:first-of-type) .glint{display:none!important}",
    "plain-stage": ".stage{background:#05101f!important}",
    "plain-planets":
      ".planet,.planet:before{box-shadow:none!important;background:none!important}.fade{opacity:1!important}",
    "layers-everything": ".links,.planet,.quote{will-change:transform}",
    "quotes-and-planets-hidden": ".planet,.quote{visibility:hidden!important}",
    "header-no-blur": "header{backdrop-filter:none!important}",
  };
  for (const [label, css] of Object.entries(variants)) {
    const result = await page.evaluate(async (css) => {
      const style = document.head.appendChild(document.createElement("style"));
      style.textContent = css;
      const frame = () => new Promise(requestAnimationFrame);
      for (let i = 0; i < 3; i++) await frame();
      const start = performance.now();
      let n = 0;
      while (performance.now() - start < 2500) (await frame(), n++);
      const ms = (performance.now() - start) / n;
      style.remove();
      return Math.round(ms);
    }, css);
    console.log("FRAME", label, result);
  }
});

test("diag viewport", async ({ page }) => {
  await page.goto(url);
  await page.setViewportSize({ width: 393, height: 852 });
  console.log(
    "VIEW",
    await page.evaluate(
      () =>
        new Promise((done) => {
          const el = document.body.appendChild(document.createElement("div"));
          el.style.cssText =
            "position:fixed;left:0;top:760px;width:10px;height:10px";
          new IntersectionObserver(([e], o) => {
            o.disconnect();
            done(
              JSON.stringify([
                innerHeight,
                e.intersectionRatio,
                e.rootBounds?.height,
              ]),
            );
          }).observe(el);
        }),
    ),
  );
});

test("diag fonts", async ({ page }) => {
  const source = (await import("node:fs")).readFileSync(
    "node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
  );
  for (const delay of [0, 1500]) {
    let deliver = () => {};
    const drawn = new Promise<void>((resolve) => (deliver = resolve));
    await page.route("https://schrift.test/plex.woff2", async (route) => {
      await drawn;
      await route.fulfill({
        body: source,
        contentType: "font/woff2",
        headers: { "access-control-allow-origin": "*" },
      });
    });
    await page.setContent(
      `<style>@font-face{font-family:Plex;src:url(https://schrift.test/plex.woff2?${delay});font-display:swap}p{font:500 12px Plex}</style><p>Text</p>`,
    );
    await page.unroute("https://schrift.test/plex.woff2");
    await page.route("https://schrift.test/**", async (route) => {
      await drawn;
      await route.fulfill({
        body: source,
        contentType: "font/woff2",
        headers: { "access-control-allow-origin": "*" },
      });
    });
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
        ]);
      note("start");
      document.fonts.addEventListener("loadingdone", () => note("done"));
      document.fonts.load(font).then((f) => note("load " + f.length));
    });
    await page.waitForTimeout(500);
    deliver();
    await page.waitForTimeout(1500);
    console.log(
      "FONTS",
      delay,
      JSON.stringify(await page.evaluate(() => (window as any).log)),
    );
  }
});
