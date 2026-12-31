import { test, expect, type Locator } from "@playwright/test";
import { build } from "esbuild";
import { isolatedSkyComparison, qualifiedSkyHub } from "./sky-hub-proof.ts";
import { fingers, phone, settled, wholeNet, zoom } from "./controls.ts";
import { pathToFileURL } from "node:url";
import { atlas } from "../src/model.ts";
import { direction, separate, sky } from "../src/sky.ts";
import { gap } from "../src/point.ts";

const historicalUrl = new URL(
  process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
);
historicalUrl.searchParams.set("datenstand", "nordlb-2025-12-31");

test("Suche, Trägerschaft, Originalbelege und Niedersachsen", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith("http")) requests.push(req.url());
  });
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  const panel = page.getByRole("dialog");
  for (const term of ["NORD/LB", "Norddeutsche Landesbank"]) {
    await search.fill(term);
    await search.press("Enter");
    await page.getByRole("button", { name: "Profil öffnen" }).click();
    await expect(panel).toContainText("Magdeburg");
    await expect(panel).toContainText("Anstalt des öffentlichen Rechts");
    await expect(panel).toContainText("Geschäftsbank");
    await expect(panel).toContainText("Staatsvertrag");
    await panel.getByRole("button", { name: "Schließen" }).click();
  }
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const table = panel.getByRole("table");
  const ring = panel.getByRole("img", { name: /Kapitalstruktur/ });
  await expect(ring).toBeVisible();
  const hanbgArc = await ring
    .locator("circle")
    .first()
    .getAttribute("stroke-dasharray");
  expect(Number(hanbgArc!.split(" ")[0])).toBeCloseTo(
    (155905786859 / 318216497531) * 100 - 0.35,
    8,
  );
  await expect(table).toContainText("3.182.164.975,31");
  await expect(table).toContainText("48,99 %");
  await expect(table).not.toContainText("58,11 %");
  await expect(panel.getByText(/Niedersachsen gesamt/).first()).toBeVisible();
  await panel
    .getByText(/Rechenweg/)
    .first()
    .click();
  await expect(panel).toContainText("1.849.164.975,90");
  await expect(panel).toContainText("58,11 %");
  await panel.getByText("Nachweise zur Zusammenfassung").click();
  await expect(
    panel.getByRole("link", { name: /Geschäftsbericht/i }).first(),
  ).toHaveAttribute("href", /#page=14/);
  for (let i = 1; i <= 9; i++)
    await expect(
      panel.getByText(new RegExp("^Anm\\. " + i + "(?:$| ·)")).first(),
    ).toBeVisible();
  await expect(panel).toContainText("Sparkassenverband Niedersachsen");
  await expect(panel).toContainText("Stand: 20. Juni 2025");
  await expect(panel).toContainText("(HanBG): 48,99 Prozent");
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    await table
      .getByRole("button", { name: "Beziehung zu " + name, exact: true })
      .click();
    await expect(panel).toContainText(name);
    await panel.getByText("Nachweise zur Trägerschaft").click();
    await panel.getByText("Nachweise zur Kapitalbeteiligung").click();
    await expect(panel.getByText(/§ 2 Abs. 1/).first()).toBeVisible();
    await expect(panel.getByText(/§ 3 Abs. 1/).first()).toBeVisible();
    await expect(panel.getByRole("link").first()).toHaveAttribute(
      "href",
      /Satzung.pdf/,
    );
    if (name.startsWith("FIDES"))
      await expect(panel).toContainText(
        "Weisungsrechte und weitere Vertragsinhalte sind nicht belegt",
      );
    await panel.getByRole("button", { name: "Zurück" }).click();
  }
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (!process.env.ATLAS_URL) expect(requests).toEqual([]);
});

test("Das Netz zeigt alle gerichteten Kapitalbeteiligungen ohne Gruppierung", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const dialog = page.getByRole("dialog");
  await expect(graph).toBeVisible();
  const links = graph.getByRole("button", { name: /→ NORD\/LB/ });
  await expect(links).toHaveCount(8);
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "Land Sachsen-Anhalt",
    "SVN",
    "SZV",
    "SBV",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", {
      name: new RegExp("^" + name + " →"),
    });
    await expect(node).toBeInViewport({ ratio: 0.99 });
    await node.click({ timeout: 3000 });
    await expect(dialog).toContainText(name);
    await expect(dialog).toContainText("Stammkapital");
    await dialog.getByRole("button", { name: "Schließen" }).click();
  }
});

test("Vom NORD/LB-Profil zurück in den Himmel und zu den Beteiligten", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const dialog = page.getByRole("dialog");
  await expect(graph).toBeVisible();
  await graph.getByRole("button", { name: "NORD/LB", exact: true }).click();
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(dialog).toContainText("Magdeburg");
  await page.keyboard.press("Escape");
  await zoom(page, "in");
  await wholeNet(page);
  for (const name of [
    "HanBG",
    "Land Niedersachsen",
    "FIDES Gamma",
    "FIDES Delta",
  ]) {
    const node = graph.getByRole("button", { name, exact: true });
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toHaveCount(0);
    // Finish the return to the overview before clicking a moving target.
    await settled(page);
    await node.click();
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/Niedersachsen gesamt/)).toHaveCount(0);
    await wholeNet(page);
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("searchbox").press("Enter");
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await wholeNet(page);
  }
});

test("Ohne Suche vom Land über die NORD/LB zur HanBG und zurück", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = (name: string) =>
    graph.getByRole("button", { name, exact: true });
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const panel = page.getByRole("dialog");
  await expect(preview).toHaveCount(0);
  const land = node("Land Niedersachsen");
  await expect(land).toBeInViewport();
  async function position(node: Locator) {
    await settled(page);
    const box = (await node.boundingBox())!;
    const viewport = (await graph.boundingBox())!;
    return [
      box.x + box.width / 2 - viewport.x - viewport.width / 2,
      box.y + box.height / 2 - viewport.y - viewport.height / 2,
    ].map((value) => Math.round(value) || 0);
  }
  const start = await position(land);
  await land.click();
  await expect(preview).toContainText("Land Niedersachsen");
  const bank = node("NORD/LB");
  await bank.click();
  await expect(preview).toContainText("NORD/LB");
  await expect(
    graph.getByRole("button", { name: /Land Niedersachsen → NORD\/LB/ }),
  ).toBeVisible();
  await zoom(page, "out");
  const hanbg = node("HanBG");
  const previous = await position(hanbg);
  await hanbg.click();
  await expect(preview).toContainText("HanBG");
  await expect(panel).toHaveCount(0);
  await expect(
    graph.getByRole("button", { name: /HanBG → NORD\/LB/ }),
  ).toBeVisible();
  await expect.poll(() => position(hanbg)).toEqual([0, 0]);
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Hannoversche Beteiligungsgesellschaft");
  await expect(
    panel.getByRole("heading", { name: "HanBG", exact: true }),
  ).toBeVisible();
  await expect(panel).toContainText("Gesellschaft");
  await expect(panel).toContainText("Eigene Beteiligungen");
  await expect(panel).toContainText("48,99 %");
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(preview).toContainText("HanBG");
  expect(await position(hanbg)).toEqual([0, 0]);
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(preview).toContainText("NORD/LB");
  await expect.poll(() => position(hanbg)).toEqual(previous);
  await wholeNet(page);
  await expect(preview).toHaveCount(0);
  await expect.poll(() => position(land)).toEqual(start);
});

test("Verschieben und Zoomen per Maus und Touch mit Rückkehr zur Gesamtansicht", async ({
  page,
}, info) => {
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const node = graph.getByRole("button", { name: "NORD/LB", exact: true });
  await expect(node).toBeVisible();
  const box = (await graph.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const offset = async () => {
    await settled(page);
    const rect = (await node.boundingBox())!;
    return Math.round(rect.x + rect.width / 2 - x) || 0;
  };
  const mobile = !!info.project.use.hasTouch;
  if (mobile) {
    const touch = await fingers(page, graph, y);
    await touch("touchStart", x - 80);
    await touch("touchMove", x - 40);
    await touch("touchEnd");
    await expect.poll(offset).toBe(40);
    await touch("touchStart", x - 40, x + 40);
    await touch("touchMove", x - 160, x + 160);
    await touch("touchEnd");
  } else {
    await page.mouse.move(x - 100, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y);
    await page.mouse.up();
    await expect.poll(offset).toBe(40);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -700);
  }
  // From so close, only the middle of the net is in the picture.
  await expect(node).toBeVisible();
  await expect(graph.getByText("HanBG", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const reset = page.getByRole("button", { name: "Gesamtansicht" });
  if (mobile) await reset.tap();
  else await reset.click();
  await expect(graph.getByText("48,99 %")).toBeVisible();
  await expect.poll(offset).toBe(0);
  if (mobile) {
    await node.tap();
    await expect(
      page.getByRole("region", { name: "Kurzvorschau" }),
    ).toContainText("NORD/LB");
  }
});

test("Aus der Nähe sind alle gleich groß, aus der Ferne treten Knotenpunkte hervor", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype as any;
    const calls = new WeakMap<HTMLCanvasElement, any[]>();
    const draw = proto.drawImage;
    const clear = proto.clearRect;
    proto.drawImage = function (source: CanvasImageSource, ...args: number[]) {
      const t = this.getTransform();
      if (args.length === 4) {
        const [x,y,w,h] = args;
        const list = calls.get(this.canvas) || [];
        list.push({ source, x,y,w,h, t:[t.a,t.b,t.c,t.d,t.e,t.f], alpha:this.globalAlpha });
        calls.set(this.canvas,list);
      }
      return draw.call(this,source,...args);
    };
    proto.clearRect = function (...args: number[]) {
      calls.set(this.canvas,[]);
      return clear.apply(this,args);
    };
    (window as any).geomStarSamples = (canvas: HTMLCanvasElement, p: {x:number,y:number}) => {
      const ratio = canvas.width / canvas.getBoundingClientRect().width;
      const all = (calls.get(canvas) || []).map((s) => {
        const [a,b,c,d,e,f] = s.t;
        const x=s.x+s.w/2,y=s.y+s.h/2;
        return {...s,px:(a*x+c*y+e)/ratio,py:(b*x+d*y+f)/ratio};
      });
      const nearby=all.filter(s=>Math.hypot(s.px-p.x,s.py-p.y)<1);
      const size=Math.round(24*ratio);
      const sample=(ctx: CanvasRenderingContext2D)=>Array.from(ctx.getImageData(p.x*ratio-size/2,p.y*ratio-size/2,size,size).data).reduce((a,v,i)=>a+(i%4===3?v:0),0);
      const isolated=nearby.map(s=>{
        const copy=document.createElement("canvas");copy.width=canvas.width;copy.height=canvas.height;
        const ctx=copy.getContext("2d")!;
        ctx.setTransform(...s.t);ctx.globalAlpha=s.alpha;
        draw.call(ctx,s.source,s.x,s.y,s.w,s.h);
        return {px:s.px,py:s.py,w:s.w,h:s.h,alpha:s.alpha,light:sample(ctx)};
      });
      return {p,ratio,isolated,publicLight:sample(canvas.getContext("2d")!), surrounding:all.filter(s=>Math.hypot(s.px-p.x,s.py-p.y)<28).map(({px,py,w,h,alpha})=>({px,py,w,h,alpha}))};
    };
  });
  await page.goto(historicalUrl.href);
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const institutions = graph.locator('button[aria-pressed="false"]');
  await expect(institutions).toHaveCount(9);
  const sizes = await institutions.evaluateAll((buttons) =>
    buttons.map((button) => {
      const { width, height } = button.getBoundingClientRect();
      return [width, height].map(Math.round);
    }),
  );
  for (const size of sizes) expect(size).toEqual(sizes[0]);
  await expect(graph.locator(".point")).toHaveCount(0);
  await page.getByRole("searchbox").press("Enter");
  await expect(institutions).toHaveCount(9);
  await expect(page).toHaveTitle(
    "Beteiligungsatlas öffentlicher Finanzinstitute",
  );

  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await settled(page);
  // Only the hubs carry names, all of them as stars.
  const named = graph.locator(".planet");
  const hubs = await named.evaluateAll((all) =>
    all.map((el) => el.getAttribute("aria-label")!),
  );
  expect(hubs.length).toBeGreaterThan(4);
  // The number of names depends on the usable area, not on a fixed dataset.
  const screen = await graph.evaluate((el) => ({
    width: el.clientWidth,
    height: el.clientHeight,
  }));
  const scale = Math.min(
    2,
    Math.max(1, Math.min(screen.width / 1500, screen.height / 800)),
  );
  const width = screen.width / scale,
    height = screen.height / scale;
  expect(hubs.length).toBeLessThanOrEqual(Math.round((width * height) / 17000));
  await expect(graph.locator(".planet.point")).toHaveCount(hubs.length);
  // Count distinct neighbours directly from the researched relationships,
  // not from the map's own ranking or the names that happen to be displayed.
  const degree = new Map(
    atlas.graph.institutions.map(({ id }) => [id, new Set<string>()]),
  );
  for (const { source, target } of atlas.graph.relationships) {
    degree.get(source)!.add(target);
    degree.get(target)!.add(source);
  }
  const leaders = [...degree].sort(
    ([a, linksA], [b, linksB]) => linksB.size - linksA.size || (a < b ? -1 : 1),
  );
  const ranks = leaders
    .slice(0, phone(page) ? 3 : 4)
    .map(([id, links]) => ({ id, degree: links.size }));
  const raw = ranks.filter((r) => !hubs.includes(atlas.profile(r.id).short));
  const qualified = new Map<string, { x: number; y: number }>();
  if (raw.length && !process.env.ATLAS_URL) {
    // Match the native public opening to an independent real Picture paint
    // of the same dimensions, with the actual browser font. No presumed
    // name budget or rank alone excuses an absent label.
    const bundle = await build({
      entryPoints: ["tests/all-nets.tsx", "src/style.css"],
      bundle: true,
      write: false,
      outdir: "unused",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
    });
    const harness = await page.context().newPage();
    try {
      await harness.setContent("<!doctype html><div id=root></div>");
      for (const { path, text } of bundle.outputFiles)
        await (path.endsWith(".css")
          ? harness.addStyleTag({ content: text })
          : harness.addScriptTag({ content: text }));
      const traces = await harness.evaluate(
        async ({ width, height, ids, ranks }) => {
          const map = await window.openMap({ width, height });
          return ids.map((id) => map.hubOpeningTrace(id, ranks));
        },
        {
          width,
          height,
          ids: raw.map((r) => r.id),
          ranks: ranks.map((r) => r.id),
        },
      );
      const evidence = [];
      for (const trace of traces) {
        const { home, near } = trace;
        const pixel = await graph.evaluate(
          (el, p) => {
            const canvas = el.querySelectorAll("canvas")[1],
              ratio = canvas.width / canvas.getBoundingClientRect().width;
            return Array.from(
              canvas
                .getContext("2d")!
                .getImageData(
                  Math.round(p.x * ratio),
                  Math.round(p.y * ratio),
                  1,
                  1,
                ).data,
            );
          },
          { x: home.point.x * scale, y: home.point.y * scale },
        );
        const names = home.labels.map((l) => atlas.profile(l.id).short);
        const sameOpening = JSON.stringify(names) === JSON.stringify(hubs);
        const accepted = qualifiedSkyHub(
          home,
          ranks,
          near.passes,
          pixel,
          sameOpening,
        );
        evidence.push({ trace, pixel, sameOpening, accepted });
        if (accepted)
          qualified.set(home.id, {
            x: home.point.x * scale,
            y: home.point.y * scale,
          });
      }
      await info.attach("ranked-open-sky-names-original-and-actual-proof", {
        body: JSON.stringify({ raw, oldFirst: hubs[0], ranks, evidence }),
        contentType: "application/json",
      });
    } finally {
      await harness.close();
    }
  }
  for (const { id } of raw) {
    if (process.env.ATLAS_URL) expect(hubs).toContain(atlas.profile(id).short);
    expect(
      qualified.has(id),
      "Absent top-ranked hub name lacks actual room/near evidence: " + id,
    ).toBe(true);
  }
  // The largest shines widest. Next to the middle of a star all are bright.
  // Stars need not carry names: growing data can use the entire name budget
  // before reaching a smaller isolated hub. Project the whole current sky
  // into the actual canvas, and pick a genuinely isolated lower-ranked star
  // independent of which names fit. Sample the rendered canvas, not the model.
  const map = sky(atlas.graph, width > height ? 1.8 : 0.75, (id) =>
    direction(atlas.landsOf(id)),
  );
  const { left, right, top, bottom } = map.box;
  const fit = Math.min(
    (width - 28) / (right - left),
    (height - 28) / (bottom - top),
  );
  const all = [...separate(map.positions)].map(([id, p]) => ({
    id,
    degree: degree.get(id)!.size,
    x: ((p.x - (left + right) / 2) * fit + width / 2) * scale,
    y: ((p.y - (top + bottom) / 2) * fit + height / 2) * scale,
  }));
  for (const [id, p] of qualified)
    expect(
      gap(
        p,
        all.find((s) => s.id === id)!,
      ),
      "Actual opening and projected position disagree: " + id,
    ).toBeLessThan(1);
  const largest = all.find((s) => s.id === leaders[0][0])!;
  // The actual largest star remains the visual comparison anchor even
  // where all eight name slots are occupied. Preserve the old first-name
  // assertion whenever the largest has its name.
  if (!qualified.has(largest.id))
    expect(hubs[0]).toBe(atlas.profile(largest.id).short);
  const center =
    qualified.get(largest.id) ??
    (await named.first().evaluate((el) => {
      const box = el.getBoundingClientRect();
      const canvas = el
        .closest(".viewport")!
        .querySelectorAll("canvas")[1]
        .getBoundingClientRect();
      return {
        x: box.x + box.width / 2 - canvas.x,
        y: box.y + box.height / 2 - canvas.y,
      };
    }));
  expect(gap(center, largest)).toBeLessThan(1);
  const apart = (star: typeof largest) =>
    Math.min(...all.filter((s) => s.id !== star.id).map((s) => gap(s, star)));
  const comparison = isolatedSkyComparison(
    all
      .filter((s) => s.degree > 1 && s.degree * 2 <= largest.degree)
      .map((s) => ({ ...s, apart: apart(s) })),
    largest.degree,
    screen.width,
    screen.height,
    !process.env.ATLAS_URL,
  );
  const lone = comparison.chosen;
  if (!comparison.old)
    await info.attach("original-isolated-six-degree-candidate-absent", {
      body: JSON.stringify({ old: null, chosen: lone ?? null }),
      contentType: "application/json",
    });
  expect(lone, "A lower-ranked, isolated star in the picture").toBeDefined();
  if (!lone) throw Error("No isolated comparison star");
  expect(lone.degree).toBeLessThan(largest.degree);
  expect(apart(lone)).toBeGreaterThan(28);
  const light = (at: { x: number; y: number }) =>
    graph.evaluate((net, at) => {
      const canvas = net.querySelectorAll("canvas")[1];
      const box = canvas.getBoundingClientRect();
      const ratio = canvas.width / box.width;
      const size = Math.round(24 * ratio);
      const { data } = canvas
        .getContext("2d")!
        .getImageData(
          at.x * ratio - size / 2,
          at.y * ratio - size / 2,
          size,
          size,
        );
      return data.reduce((sum, v, i) => sum + (i % 4 === 3 ? v : 0), 0);
    }, at);
  const faint = await light(lone);
  expect(faint).toBeGreaterThan(0);
  const bright = await light(center);
  if (!comparison.old)
    await info.attach("actual-isolated-star-brightness", {
      body: JSON.stringify({
        largest,
        lower: lone,
        bright,
        faint,
        requiredRatio: 1.4,
      }),
      contentType: "application/json",
    });
  const eligible=all.filter(s=>s.degree>1&&s.degree*2<=largest.degree&&apart(s)>28&&s.x>14&&s.x<screen.width-14&&s.y>22&&s.y<screen.height-22).sort((a,b)=>b.degree-a.degree);
  const diagnostic = await graph.evaluate((el, ps) => {
    const canvas=el.querySelectorAll("canvas")[1];
    return ps.map(p=>(window as any).geomStarSamples(canvas,p));
  }, [center,...eligible]);
  const details = { largest, lower:lone, old:comparison.old, bright,faint, diagnostic, candidates:all.filter(s=>s.degree>1&&s.degree*2<=largest.degree&&apart(s)>28&&s.x>14&&s.x<screen.width-14&&s.y>22&&s.y<screen.height-22).map(s=>({id:s.id,degree:s.degree,x:s.x,y:s.y})).sort((a,b)=>b.degree-a.degree).slice(0,30) };
  console.log("GEOM_BRIGHT",JSON.stringify(details));
  await info.attach("BW actual public raster replay",{body:JSON.stringify(details),contentType:"application/json"});
  expect(bright).toBeGreaterThan(1.4 * faint);
});
test("Die Karte zeigt nur Navigation und den Zugang zur Abdeckung", async ({
  page,
}) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await expect(
    page.getByRole("button", {
      name: /Kapitalstruktur|Zusammengefasst|Einzeln|Quellen|Netzwerk/,
    }),
  ).toHaveCount(0);
  await expect(page.getByText(/Weisungsrechte/)).toHaveCount(0);
  await page.getByRole("button", { name: /Datenstand/ }).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("NORD/LB und unmittelbare Träger");
  await expect(panel).toContainText("22.12.2026");
  await expect(panel).toContainText("31.12.2025");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Hilfe" }).click();
  await expect(panel).not.toContainText(/NORD|HanBG|Zusammengefasst/);
});

test("Profilverlauf und Kartenverlauf bleiben unabhängig", async ({ page }) => {
  await page.goto(historicalUrl.href);
  const preview = page.getByRole("region", { name: "Kurzvorschau" });
  const panel = page.getByRole("dialog");
  const button = (name: string) =>
    panel.getByRole("button", { name, exact: true });
  await page.getByRole("searchbox").fill("HanBG");
  await page.getByRole("searchbox").press("Enter");
  await expect(preview).toContainText("1 erfasste Verbindung");
  await expect(preview).not.toContainText("NORD/LB");
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await expect(panel).toContainText("Kapitalstruktur noch nicht erfasst");
  await expect(panel.getByRole("table")).toHaveCount(0);
  await expect(panel).not.toContainText("Niedersachsen gesamt");
  expect(await panel.evaluate((el) => el.clientWidth >= innerWidth - 1)).toBe(
    // Up to this width the panel takes the whole screen.
    page.viewportSize()!.width <= 760,
  );
  await button("NORD/LB").click();
  await panel
    .getByRole("table")
    .getByRole("button", { name: "Land Niedersachsen", exact: true })
    .click();
  await expect(
    panel.getByRole("heading", { name: "Land Niedersachsen" }),
  ).toBeVisible();
  await expect(panel).not.toContainText("Kapitalstruktur");
  await button("Zurück").click();
  await expect(panel.getByRole("table")).toBeVisible();
  await button("Schließen").click();
  await expect(preview).toContainText("HanBG");
  await preview.getByRole("button", { name: "Profil öffnen" }).click();
  await button("NORD/LB").click();
  await button("Auf Karte zeigen").click();
  await expect(preview).toContainText("8 erfasste Verbindungen");
  await preview.getByRole("button", { name: "Zurück" }).click();
  await expect(preview).toContainText("HanBG");
});

test("Zurück erhält den aufgeklappten Rechenweg und den gezoomten Kartenausschnitt", async ({
  page,
}) => {
  await page.goto(historicalUrl.href);
  const search = page.getByRole("searchbox");
  await search.fill("NORD/LB");
  await search.press("Enter");
  await zoom(page, "in");
  const panel = page.getByRole("dialog");
  const graph = page.getByRole("region", { name: "Beteiligungsnetz" });
  const neighbor = graph.getByRole("button", { name: "HanBG", exact: true });
  await neighbor.hover();
  // Within the net: on a low screen, tapping "Zurück" scrolls the page.
  const position = async () =>
    Math.round(
      (await neighbor.boundingBox())!.y - (await graph.boundingBox())!.y,
    );
  const before = await position();
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  await panel.getByText("Rechenweg").click();
  const proof = panel.getByText("Nachweise zur Zusammenfassung");
  await proof.click();
  await panel
    .getByRole("button", { name: "HanBG", exact: true })
    .last()
    .click();
  await panel.getByRole("button", { name: "Zurück" }).click();
  await expect.soft(proof).toBeVisible();
  await expect.soft(panel.getByText("Anm. 1 · Rundung")).toBeVisible();
  await panel.getByRole("button", { name: "Auf Karte zeigen" }).click();
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Kurzvorschau" }),
  ).toContainText("NORD/LB");
  await expect.poll(position).toBe(before);
});

test("HanBG zeigt das Stammkapital des Landes Niedersachsen im aktuellen Profil", async ({
  page,
}, info) => {
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  const search = page.getByRole("searchbox");
  await search.fill("HanBG");
  await search.press("Enter");
  await page.getByRole("button", { name: "Profil öffnen" }).click();
  const panel = page.getByRole("dialog");
  const ring = panel.getByRole("img", {
    name: "Kapitalstruktur nach Anteilen",
  });
  const table = panel.getByRole("table");
  await expect(ring.locator("circle")).toHaveCount(1);
  await expect(
    table.getByRole("row", { name: /Land Niedersachsen/ }),
  ).toContainText("315.978.000,00 €");
  await expect(table).toContainText("100,00 %");
  await expect(table.locator("i")).toHaveCSS(
    "background-color",
    "rgb(157, 202, 255)",
  );
  await expect(panel).toContainText("48,99 %");
  await ring.scrollIntoViewIfNeeded();
  const box = (await ring.boundingBox())!;
  const x = box.x + box.width * 0.9,
    y = box.y + box.height * 0.5;
  if (info.project.use.hasTouch) await page.touchscreen.tap(x, y);
  else {
    await page.mouse.move(x, y);
    await expect(panel.locator(".chart .center")).toContainText(
      "Land Niedersachsen",
    );
    await page.mouse.click(x, y);
  }
  await expect(panel).toContainText(
    "315.978.000,00 € von 315.978.000,00 € Stammkapital",
  );
  await panel
    .getByText("Nachweise zur Kapitalbeteiligung", { exact: true })
    .click();
  await expect(
    panel
      .getByRole("link", { name: /Geschäftsbericht 2025 der HanBG/ })
      .first(),
  ).toHaveAttribute(
    "href",
    "https://www.mf.niedersachsen.de/download/89481/Geschaeftsbericht_2025_nicht_barrierefrei_wird_nachgeliefert_.pdf",
  );
});
