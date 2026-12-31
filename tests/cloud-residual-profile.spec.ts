import { test, expect, type Page } from "@playwright/test";
import { choose, settled, zoom, fingers, back, phone } from "./controls.ts";
import { pathToFileURL } from "node:url";
const url = process.env.ATLAS_URL || pathToFileURL("dist/index.html").href;
// Diagnostic wall-clock budget only; all original phase timing remains raw.
test.setTimeout(90_000);
const interval = (values: number[], fraction: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ??
    0
  );
};
declare global {
  interface Window {
    tempo?: {
      start(): void;
      stop(): {
        elapsed: number;
        gaps: number[];
        long: number[];
        longSupported: boolean;
        profile: Record<string,{calls:number,total:number,max:number,over16:number}>;
        counts: Record<string,number>;
      };
    };
  }
}
async function open(page: Page) {
  await page.setViewportSize(
    test.info().project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 },
  );
  await page.addInitScript(() => {
    const g = globalThis as any;
    function fresh(){ g.__atlasProfile = {}; g.__atlasCounts = {}; }
    fresh();
    g.__atlasCount = (key:string) => g.__atlasCounts[key]=(g.__atlasCounts[key]??0)+1;
    g.__atlasRecord = (key:string, ms:number) => {
      const p = g.__atlasProfile[key] ??= {calls:0,total:0,max:0,over16:0};
      p.calls++; p.total+=ms; p.max=Math.max(p.max,ms); if(ms>16) p.over16++;
    };
    let begin = 0,
      last = 0,
      active = false,
      gaps: number[] = [],
      long: number[] = [];
    const supported =
      typeof PerformanceObserver !== "undefined" &&
      PerformanceObserver.supportedEntryTypes?.includes("longtask");
    if (supported) {
      new PerformanceObserver((list) => {
        if (active)
          for (const e of list.getEntries())
            if (e.startTime >= begin) long.push(e.duration);
      }).observe({ type: "longtask", buffered: false });
    }
    const frame = (now: number) => {
      if (active) {
        if (last) gaps.push(now - last);
        last = now;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    window.tempo = {
      start() {
        fresh();
        begin = performance.now();
        last = 0;
        gaps = [];
        long = [];
        active = true;
      },
      stop() {
        active = false;
        return {
          elapsed: performance.now() - begin,
          gaps: [...gaps],
          long: [...long],
          longSupported: !!supported,
          profile: {...g.__atlasProfile},
          counts: {...g.__atlasCounts},
        };
      },
    };
  });
  const start = Date.now();
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await settled(page);
  console.log(
    "ATLAS_TEMPO_COLD " +
      JSON.stringify({
        variant: process.env.ATLAS_TEMPO_VARIANT,
        project: test.info().project.name,
        elapsed: Date.now() - start,
        profile: await page.evaluate(() => (globalThis as any).__atlasProfile),
      }),
  );
}
async function measure(
  page: Page,
  phase: string,
  act: () => Promise<unknown>,
  extra?: () => Promise<unknown>,
) {
  await page.evaluate(() => window.tempo!.start());
  await act();
  await settled(page);
  const r = await page.evaluate(() => window.tempo!.stop());
  const proof = await extra?.();
  const result = {
    variant: process.env.ATLAS_TEMPO_VARIANT,
    project: test.info().project.name,
    phase,
    ...r,
    frames: r.gaps.length,
    p50: interval(r.gaps, 0.5),
    p95: interval(r.gaps, 0.95),
    max: Math.max(0, ...r.gaps),
    over50: r.gaps.filter((x) => x > 50).length,
    proof,
  };
  console.log("ATLAS_TEMPO " + JSON.stringify(result));
  return result;
}
async function state(page: Page) {
  return page.locator(".viewport").evaluate((el) => {
    const selected = el.querySelector<HTMLElement>(
      '.planet[aria-pressed="true"]',
    );
    const box = el.getBoundingClientRect();
    const own = [...el.querySelectorAll<HTMLElement>(".planet:not(.fade)")];
    const sample = own.map((e) => {
      const b = e.getBoundingClientRect(),
        x = b.x + b.width / 2,
        y = b.y + b.height / 2;
      return {
        id: e.getAttribute("aria-label"),
        x,
        y,
        inbounds:
          x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
        named: !!e.querySelector("span"),
      };
    });
    const focus = selected?.getAttribute("aria-label");
    return {
      focus,
      width: box.width,
      height: box.height,
      own: own.length,
      named: sample.filter((x) => x.named).length,
      inbounds: sample.filter((x) => x.inbounds).length,
      center: sample.find((x) => x.id === focus),
    };
  });
}
test("Benchmark: echtes Öffnen, Stern-Auswahl, Zurück und Wiederöffnen", async ({
  page,
}) => {
  await open(page);
  for (const name of ["SVWL", "SVBW", "SVWL", "SVBW"]) {
    await measure(
      page,
      "select-" + name,
      () => choose(page, name),
      () => state(page),
    );
  }
  const before = await state(page);
  const point = await page
    .locator('.viewport .planet[aria-label="Gemeinde Ittlingen"]')
    .evaluate((el) => {
      const b = el.getBoundingClientRect();
      return {
        x: b.x + b.width / 2,
        y: b.y + b.height / 2,
        exact: el.contains(
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
        ),
      };
    });
  const r = await measure(
    page,
    "star-tap",
    () =>
      phone(page)
        ? page.touchscreen.tap(point.x, point.y)
        : page.mouse.click(point.x, point.y),
    () => state(page),
  );
  console.log(
    "ATLAS_TEMPO_TAP " +
      JSON.stringify({
        variant: process.env.ATLAS_TEMPO_VARIANT,
        project: test.info().project.name,
        point,
        before,
        after: r.proof,
      }),
  );
  if (process.env.ATLAS_TEMPO_VARIANT === "current") {
    expect((r.proof as Awaited<ReturnType<typeof state>>).focus).toBe(
      "Gemeinde Ittlingen",
    );
  }
  if (await back(page).count())
    await measure(
      page,
      "back-to-SVBW",
      () => back(page).click(),
      () => state(page),
    );
});
for (const turn of [0, 1])
  test(
    "Benchmark: reale Finger oder Maus schieben, heran und zurück " + turn,
    async ({ page }) => {
      await open(page);
      await measure(
        page,
        "select-SVBW-cold",
        () => choose(page, "SVBW"),
        () => state(page),
      );
      const view = page.locator(".viewport"),
        box = (await view.boundingBox())!,
        x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      if (phone(page)) {
        const touch = await fingers(page, view, y);
        await measure(
          page,
          "drag-" + turn,
          async () => {
            await touch("touchStart", x);
            for (const d of [15, 30, 45, 60, 75])
              await touch("touchMove", x + d);
            await touch("touchEnd");
          },
          () => state(page),
        );
        await measure(
          page,
          "drag-back-" + turn,
          async () => {
            await touch("touchStart", x + 75);
            for (const d of [60, 45, 30, 15, 0])
              await touch("touchMove", x + d);
            await touch("touchEnd");
          },
          () => state(page),
        );
      } else {
        await measure(
          page,
          "drag-" + turn,
          async () => {
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + 75, y, { steps: 5 });
            await page.mouse.up();
          },
          () => state(page),
        );
        await measure(
          page,
          "drag-back-" + turn,
          async () => {
            await page.mouse.move(x + 75, y);
            await page.mouse.down();
            await page.mouse.move(x, y, { steps: 5 });
            await page.mouse.up();
          },
          () => state(page),
        );
      }
      await measure(
        page,
        "zoom-in-" + turn,
        async () => {
          for (let i = 0; i < 5; i++) {
            await zoom(page, "in", { x, y });
            await settled(page);
          }
        },
        () => state(page),
      );
      await measure(
        page,
        "zoom-out-" + turn,
        async () => {
          for (let i = 0; i < 5; i++) {
            await zoom(page, "out", { x, y });
            await settled(page);
          }
        },
        () => state(page),
      );
    },
  );
test("Benchmark: Rotation und Rückkehr zum sichtbaren SVWL-Netz", async ({
  page,
}) => {
  await open(page);
  await measure(
    page,
    "select-SVWL-cold",
    () => choose(page, "SVWL"),
    () => state(page),
  );
  const size = page.viewportSize()!;
  await measure(
    page,
    "rotate",
    () => page.setViewportSize({ width: size.height, height: size.width }),
    () => state(page),
  );
  await measure(
    page,
    "rotate-return",
    () => page.setViewportSize(size),
    () => state(page),
  );
  await measure(
    page,
    "select-SVBW",
    () => choose(page, "SVBW"),
    () => state(page),
  );
  await measure(
    page,
    "SVBW-rotate",
    () => page.setViewportSize({ width: size.height, height: size.width }),
    () => state(page),
  );
  await measure(
    page,
    "SVBW-rotate-return",
    () => page.setViewportSize(size),
    () => state(page),
  );
});
