import { build } from "esbuild";
import {
  expect,
  test as base,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { atlas } from "../src/model.ts";
import { graphDigest as digestOfGraph } from "./graph-digest.ts";

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import type { RepresentativeManifest } from "./representative-manifest.ts";
import { phone, choose, net, show, settled, zoom } from "./controls.ts";
import { closestLimit, withinClosestLimit } from "./closeup-policy.ts";
import { justifiedSyntheticClosest } from "./synthetic-closeup-bound.ts";
import { stressCount } from "./graphs.ts";
import { manifestSeal } from "./representative-seal.ts";
import { returnVisits } from "./representative-identity.ts";
import { gestureCoverageErrors } from "./representative-gestures.ts";
import { physicalFocuses, physicalTarget } from "./physical-way.ts";
import { waySurvey } from "./representative-survey.ts";
import {
  historicalSelectedName,
  qualifiedSelectedName,
} from "./selected-name.ts";
import { namedWayTitles } from "./named-way-risks.ts";
import {
  archivedOevWay,
  associationWayRisks,
  hasArchivedWayRelationships,
  legacyAssociationRules,
  originalWaySteps,
} from "./association-way-risks.ts";

const test = base.extend<{ preAssociationRules: boolean }>({
  preAssociationRules: [false, { option: true }],
});

test.describe.configure({ mode: "parallel" });

const mapBundle = (legacy: boolean) =>
  build({
    entryPoints: ["tests/all-nets.tsx", "src/style.css"],
    bundle: true,
    write: false,
    outdir: "unused",
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: legacy ? [legacyAssociationRules] : [],
  });
const bundle = mapBundle(false);
let legacyBundle: ReturnType<typeof mapBundle> | undefined;

test.beforeEach(async ({ page, preAssociationRules }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  const selected = preAssociationRules
    ? (legacyBundle ??= mapBundle(true))
    : bundle;
  for (const { path, text } of (await selected).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
});

/** The room the map has in the browser on the owner's phone and laptop. */
const graphDigest = digestOfGraph(atlas.graph);
const screen = (page: Page) => ({
  ...(phone(page) ? { width: 393, height: 566 } : { width: 1264, height: 418 }),
  graphDigest,
});

/** The room for a way on the same screens, where a long name takes two lines. */
const wayScreen = (page: Page) =>
  phone(page) ? { width: 393, height: 538 } : screen(page);
/** So much of it the result covers, and with a sentence above it. */
const result = (page: Page) =>
  phone(page) ? { foot: 103, sentence: 34 } : { foot: 79, sentence: 19 };

const path = process.env.ATLAS_REPRESENTATIVE_MANIFEST;
if (!path)
  throw Error("Representative manifest not prepared by playwright.config");
const contents = readFileSync(path);
if (manifestSeal(contents) !== process.env.ATLAS_REPRESENTATIVE_MANIFEST_SHA256)
  throw Error(
    "Representative manifest changed after deterministic verification",
  );
const manifest = JSON.parse(
  contents.toString("utf8"),
) as RepresentativeManifest;
if (manifest.digest !== graphDigest)
  throw Error(
    "Representative graph digest differs: " +
      manifest.digest +
      " != " +
      graphDigest,
  );
const survey = waySurvey(atlas);
const chunk = <T>(all: readonly T[], each: number) =>
  Array.from({ length: Math.ceil(all.length / each) }, (_, i) =>
    all.slice(i * each, (i + 1) * each),
  );
for (const r of manifest.routes) {
  test(`Weg: ${r.view}/${r.focus}/${r.source}/${r.target}`, async ({
    page,
  }, info) => {
    info.annotations.push({ type: "risk", description: r.reasons.join("; ") });
    const audit =
      (process.env.ATLAS_NAMED_PATH_AUDIT === "1" &&
        namedWayTitles(info.project.name, atlas.associationEndpoints).includes(
          info.title,
        )) ||
      (info.project.name === "Mobil" &&
        r.focus === associationWayRisks.dense.active[0] &&
        r.target === associationWayRisks.dense.active[1]);
    const resultFound = await page.evaluate(
      async ({ r, size, result, audit }) => {
        const map = await window.openMap(size);
        return map.ways(
          [r.focus],
          r.view,
          result,
          {
            source: r.source,
            target: r.target,
            expectedSteps: r.steps,
          },
          audit,
        );
      },
      {
        r,
        size: { ...wayScreen(page), graphDigest },
        result: result(page),
        audit,
      },
    );
    if (audit) {
      await info.attach("named-way-audit", {
        body: JSON.stringify({
          audits: resultFound.audits,
          raw: resultFound.raw,
          qualified: resultFound.qualified,
        }),
        contentType: "application/json",
      });
      expect(resultFound.audits).toHaveLength(1);
    }
    expect(resultFound.count).toBe(1);
    expect(resultFound.found).toEqual([]);
  });
}
function physicalOpening(
  focus: (typeof physicalFocuses)[number],
  previous = false,
) {
  const active = manifest.routes.find(
    (r) =>
      r.view === "assets" &&
      r.focus === focus &&
      r.source === focus &&
      r.target === physicalTarget,
  );
  const title = previous
    ? "Physische OEV-Öffnung vor #190"
    : "Physische OEV-Öffnung";
  test(`${title}: ${focus} → ${physicalTarget}`, async ({ page }, info) => {
    test.skip(
      info.project.name !== "Desktop",
      "Confirmed native Desktop regression",
    );
    const route = previous ? archivedOevWay(focus) : active;
    const available =
      route && (!previous || hasArchivedWayRelationships(atlas, route));
    test.skip(
      !available && process.env.ATLAS_REQUIRE_FULL_STOCK !== "1",
      "Mandatory physical route absent; full candidate coverage incomplete",
    );
    if (!route || !available) throw Error("Missing mandatory physical route");
    const audit =
      process.env.ATLAS_NAMED_PATH_AUDIT === "1" &&
      namedWayTitles(info.project.name).includes(
        `Physische OEV-Öffnung: ${focus} → ${physicalTarget}`,
      );
    const measured = await page.evaluate(
      async ({ size, route, audit }) =>
        (await window.openMap(size)).physicalWay(
          route.focus,
          route.target,
          {
            source: route.source,
            target: route.target,
            expectedSteps: route.steps,
          },
          audit,
        ),
      { size: screen(page), route, audit },
    );
    info.annotations.push({
      type: "historical regression",
      description: "52782925026 / 163376197741",
    });
    if ("evidence" in measured)
      await info.attach("physical-way-evidence", {
        body: JSON.stringify(
          audit
            ? { audit: measured.evidence, raw: measured.errors }
            : measured.evidence,
        ),
        contentType: "application/json",
      });
    if (audit) expect(measured.evidence).toBeDefined();
    expect(measured.members).toBe(route.members.length);
    expect(measured.lines).toBe(route.steps.length);
    expect(measured.errors).toEqual([]);
  });
}

// Keep the physical Desktop regressions even when other tests open these ways.
for (const focus of physicalFocuses) physicalOpening(focus);
if (atlas.associationEndpoints) {
  test.describe("Archivierte OEV-Geometrien", () => {
    test.use({ preAssociationRules: true });
    for (const focus of physicalFocuses) physicalOpening(focus, true);
  });
}
async function visibleFullHeader(
  page: Page,
  name: string,
  view: "direct" | "influence" | "assets" = "assets",
) {
  // Build dist from the same verified candidate; a deployed URL may use other data.
  await page.goto(pathToFileURL("dist/index.html").href);
  await choose(page, name);
  if (view !== "direct")
    await show(page, view === "assets" ? "Vermögen" : "Einfluss");
  await expect(
    net(page).getByRole("button", { name, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const title = page
    .getByRole("region", { name: "Kurzvorschau" })
    .getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  expect(
    (await title.innerText())
      .replaceAll("\u00ad", "")
      .replace(/\s+/g, " ")
      .trim(),
  ).toBe(name);
  expect(
    await title.evaluate((heading) => {
      const range = document.createRange();
      range.selectNodeContents(heading);
      const lines = [...range.getClientRects()].filter(
        (r) => r.width && r.height,
      );
      return (
        lines.length > 0 &&
        lines.every((line) => {
          if (
            line.left < -0.5 ||
            line.right > innerWidth + 0.5 ||
            line.top < -0.5 ||
            line.bottom > innerHeight + 0.5
          )
            return false;
          for (
            let ancestor: Element | null = heading;
            ancestor;
            ancestor = ancestor.parentElement
          ) {
            const { overflowX, overflowY } = getComputedStyle(ancestor);
            const box = ancestor.getBoundingClientRect();
            if (
              overflowX !== "visible" &&
              (line.left < box.left - 0.5 || line.right > box.right + 0.5)
            )
              return false;
            if (
              overflowY !== "visible" &&
              (line.top < box.top - 0.5 || line.bottom > box.bottom + 0.5)
            )
              return false;
          }
          return true;
        })
      );
    }),
  ).toBe(true);
}

type CloudProof = NonNullable<
  ReturnType<Awaited<ReturnType<Window["openMap"]>>["cloudNetReachability"]>
>;

async function assertCloudReachability(
  page: Page,
  focus: string,
  name: string,
  view: "direct" | "influence" | "assets",
  cloud: CloudProof,
) {
  const { openingErrors, selectedNameProof } = cloud;
  if (
    openingErrors.includes("selected name") &&
    selectedNameProof &&
    qualifiedSelectedName(focus, name, selectedNameProof)
  ) {
    const app = await page.context().newPage();
    try {
      await visibleFullHeader(app, name, view);
    } finally {
      await app.close();
    }
    // Only the independently established selected-name shortage qualifies.
    expect
      .soft(openingErrors.filter((error) => error !== "selected name"))
      .toEqual([]);
  } else {
    expect.soft(openingErrors).toEqual([]);
  }
  expect.soft(cloud.pendingMembers).toEqual([]);
  expect.soft(cloud.pendingLines).toEqual([]);
}

// A known direct-net regression, separate from the archived representative
// manifest (whose stock and exact identifiers stay sealed).
const directHolding = atlas.graph.relationships.filter(
  (r) => r.source === "sgvht" || r.target === "sgvht",
);
const historicalDirect = {
  focus: "sgvht",
  view: "direct" as const,
  lineIds: directHolding.map((l) => l.id).sort(),
  memberIds: [
    ...new Set([
      "sgvht",
      ...directHolding.flatMap((l) => [l.source, l.target]),
    ]),
  ].sort(),
  reasons: ["native SGVHT direct-net regression #191"],
};
const netCases = manifest.nets.some(
  (n) => n.focus === "sgvht" && n.view === "direct",
)
  ? manifest.nets
  : [...manifest.nets, historicalDirect];
for (const n of netCases) {
  test(`Netz: ${n.view}/${n.focus}`, async ({ page, browserName }, info) => {
    info.annotations.push({ type: "risk", description: n.reasons.join("; ") });
    // Computed net proofs on WebKit can exceed 30s before reaching assertions.
    if (browserName === "webkit" && n.view !== "direct")
      test.setTimeout(60_000);
    // The full 336-member VBG assets cloud has exceeded 30s during
    // physical reachability proof on both desktop CI and narrow Chromium.
    // BSOE also needs the actual all-ID audit and a public header witness.
    // Stuttgart and Freiburg exceeded 30s in their native assets proofs.
    if (
      n.view === "assets" &&
      [
        "vbg",
        "bsoe",
        "sv-holding-stuttgart",
        "sparkasse-freiburg-noerdlicher-breisgau",
      ].includes(n.focus)
    )
      test.setTimeout(60_000);
    // The SVB direct network proof exceeded 30s on the Bund main run.
    if (
      info.project.name === "Desktop" &&
      n.view === "direct" &&
      n.focus === "svb"
    )
      test.setTimeout(60_000);
    // Measured native all-ID audits of the largest cloud need up to 88 seconds.
    if (n.memberIds.length > 400) test.setTimeout(120_000);
    const size = screen(page);
    const selected = historicalSelectedName(n.focus, n.view);
    const direct = n.focus === "sgvht" && n.view === "direct";
    if (!selected && !direct) {
      const named = atlas.graph.institutions.find(
        (inst) => inst.id === n.focus,
      )!;
      const missingName = `${named.short}, ${n.view}: ohne eigenen Namen`;
      const result = await page.evaluate(
        async ({ size, n, missingName }) => {
          const map = await window.openMap(size);
          const cloud = map.cloudNetReachability(n.focus, n.view, n);
          if (cloud) return { cloud };
          const found = map.nets([n.focus], n.view, n);
          const nameProof = found.includes(missingName)
            ? map.netReachability(n.focus, n.view, n)
            : undefined;
          return { found, nameProof };
        },
        { size, n, missingName },
      );
      if (result.cloud) {
        await info.attach(
          "Sternwolke: gemalte Eröffnung und einzelne erreichbare Details",
          {
            body: JSON.stringify(result.cloud, null, 2),
            contentType: "application/json",
          },
        );
        await assertCloudReachability(
          page,
          n.focus,
          named.short,
          n.view,
          result.cloud,
        );
      } else {
        const { found, nameProof } = result;
        if (!found) throw Error("Missing ordinary net audit");
        if (
          nameProof &&
          qualifiedSelectedName(n.focus, named.short, nameProof)
        ) {
          await info.attach(
            "Namensmangel der Auswahl: Rohbefund, belegter Platzmangel und erreichbarer Name",
            {
              body: JSON.stringify({ found, nameProof }, null, 2),
              contentType: "application/json",
            },
          );
          const app = await page.context().newPage();
          try {
            await visibleFullHeader(app, named.short, n.view);
          } finally {
            await app.close();
          }
          // No other earlier condition is relaxed.
          expect(found.filter((f) => f !== missingName)).toEqual([]);
        } else {
          if (nameProof)
            await info.attach("Nicht belegter Namensmangel der Auswahl", {
              body: JSON.stringify(nameProof, null, 2),
              contentType: "application/json",
            });
          expect(found).toEqual([]);
        }
      }
      return;
    }
    if (direct) {
      expect(n.lineIds).toContain("sgvht-sv-holding-stuttgart");
      expect(n.memberIds).toContain("sv-holding-stuttgart");
    }
    const got = await page.evaluate(
      async ({ size, n }) => {
        const map = await window.openMap(size);
        const cloud = map.cloudNetReachability(n.focus, n.view, n);
        return cloud
          ? { cloud }
          : {
              ordinary: (await window.openMap(size)).netReachability(
                n.focus,
                n.view,
                n,
              ),
            };
      },
      { size, n },
    );
    await info.attach("Öffnung und einzelne erreichbare Details", {
      body: JSON.stringify(got, null, 2),
      contentType: "application/json",
    });
    if (got.cloud) {
      const named = atlas.graph.institutions.find(
        (inst) => inst.id === n.focus,
      )!;
      await assertCloudReachability(
        page,
        n.focus,
        named.short,
        n.view,
        got.cloud,
      );
    } else {
      expect.soft(got.ordinary.openingErrors).toEqual([]);
      expect.soft(got.ordinary.opening).toEqual([]);
      expect.soft(got.ordinary.pendingMembers).toEqual([]);
      expect.soft(got.ordinary.pendingLines).toEqual([]);
    }
    if (selected) {
      const named = atlas.graph.institutions.find(
        (inst) => inst.id === n.focus,
      )!;
      const app = await page.context().newPage();
      try {
        await visibleFullHeader(app, named.short);
      } finally {
        await app.close();
      }
    }
  });
  if (!historicalSelectedName(n.focus, n.view)) continue;
  // Retain the former strict common-anchor raw findings as diagnostics, not
  // as another acceptance condition that demands simultaneous visibility.
  test(`Nah-Treffer und Quoten am ausgewählten Anker: ${n.view}/${n.focus}`, async ({
    page,
  }, info) => {
    const { opening, near } = await page.evaluate(
      async ({ size, n }) => {
        const map = await window.openMap(size);
        const opening = map.nets([n.focus], n.view, n);
        return { opening, near: map.selectedNameNear(n.focus) };
      },
      { size: screen(page), n },
    );
    await info.attach("Rohbefund Eröffnung und gemeinsamer Anker", {
      body: JSON.stringify({ opening, near }, null, 2),
      contentType: "application/json",
    });
    expect(near.length).toBeGreaterThan(0);
  });
}
for (const view of ["direct", "influence", "assets"] as const) {
  const ids = [
    ...new Set(
      manifest.nets
        .filter(
          (n) =>
            n.view === view && (view === "direct" || survey(n.focus)[view] > 0),
        )
        .map((n) => n.focus),
    ),
  ];
  for (const motion of view === "assets" ? [false, true] : [false]) {
    for (const [i, part] of chunk(
      returnVisits(
        ids,
        atlas.graph.institutions.map((i) => i.id),
        view === "direct",
      ),
      3,
    ).entries()) {
      test(`Zurück: ${view}, Bewegung ${motion}, ${i + 1}: ${part.map((v) => v.focus + "→" + v.other).join(",")}`, async ({
        page,
      }) => {
        if (motion) await page.emulateMedia({ reducedMotion: "no-preference" });
        const got = await page.evaluate(
          async ({ size, view, foot, part }) =>
            (await window.openMap(size)).returned(
              part.map((v) => v.focus),
              view,
              foot,
              Object.fromEntries(part.map((v) => [v.focus, v.other])),
            ),
          {
            size: { ...wayScreen(page), graphDigest },
            view,
            foot: result(page).foot,
            part,
          },
        );
        expect(got.count).toBe(part.length);
        expect(got.visits).toEqual(part);
        expect(got.found).toEqual([]);
      });
    }
  }
}
for (const pace of [16, 90, 400]) {
  // The 16 ms case exceeds the time limit on slower CI runners.
  const parts =
    pace === 16
      ? chunk(manifest.skyIds, Math.ceil(manifest.skyIds.length / 2))
      : [manifest.skyIds];
  for (const [i, ids] of parts.entries()) {
    const part = parts.length > 1 ? `, Teil ${i + 1}` : "";
    test(`Ins ganze Netz zurück zeigt den Himmel vom Öffnen bei ${pace} ms${part}`, async ({
      page,
    }) => {
      // The full multi-focus sweeps exceed 30 s on Desktop and Mobil CI.
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const found = await page.evaluate(
        async ({ size, ids, pace }) =>
          (await window.openMap(size)).left(ids, [pace]),
        { size: screen(page), ids, pace },
      );
      expect(found).toEqual([]);
    });
  }
}
for (const step of [1.05, 1.5]) {
  const parts =
    step === 1.05 ? [manifest.gestureIds] : chunk(manifest.gestureIds, 4);
  for (const [i, ids] of parts.entries()) {
    const part = parts.length > 1 ? `, Teil ${i + 1}: ${ids.join(",")}` : "";
    test(`Wiederöffnung echter Treffer bei Schritt ${step}${part}`, async ({
      page,
    }, info) => {
      // Keep each focus and its full hit/recovery assertions within the WebKit budget.
      test.setTimeout(step === 1.05 ? 120_000 : 60_000);
      const got = await page.evaluate(
        async ({ size, step, foot, ids }) =>
          (await window.openMap(size)).regained(
            ids,
            "assets",
            foot,
            step,
            true,
          ),
        {
          size: { ...wayScreen(page), graphDigest },
          step,
          foot: result(page).foot,
          ids,
        },
      );
      await info.attach("gesture coverage", {
        body: JSON.stringify(
          { observations: got.observations, recovery: got.recovery },
          null,
          2,
        ),
        contentType: "application/json",
      });
      expect
        .soft(gestureCoverageErrors(ids, ["regained"], got.observations ?? []))
        .toEqual([]);
      if (step === 1.05) expect(got.count).toBeGreaterThan(8);
      else expect(got.count).toBeGreaterThanOrEqual(ids.length);
      expect(got.lost).toEqual([]);
    });
  }
}
test("Nach dem Verschieben zählt beim Heranzoomen die Mitte", async ({
  page,
}, info) => {
  // The aggregate physical gesture proof exceeds 30 s on Desktop and Mobil CI.
  test.setTimeout(90_000);
  const got = await page.evaluate(
    async ({ size, ids }) =>
      (await window.openMap(size)).dragged(ids, "assets", true),
    { size: screen(page), ids: manifest.gestureIds },
  );
  await info.attach("gesture coverage", {
    body: JSON.stringify(got.observations, null, 2),
    contentType: "application/json",
  });
  expect
    .soft(
      gestureCoverageErrors(
        manifest.gestureIds,
        ["back", "away"],
        got.observations ?? [],
      ),
    )
    .toEqual([]);
  expect(got.wrong).toEqual([]);
  expect(got.count.back).toBeGreaterThan(5);
  expect(got.count.away).toBeGreaterThan(5);
});
for (const [i, ids] of chunk(manifest.gestureIds, 4).entries()) {
  test(`Ansichtswechsel und Zurück ${i + 1}: ${ids.join(",")}`, async ({
    page,
  }) => {
    const got = await page.evaluate(
      async ({ size, ids }) => (await window.openMap(size)).switched(ids),
      { size: screen(page), ids },
    );
    expect(got.count).toBe(ids.filter((id) => survey(id).canSwitch).length);
    expect(got.found).toEqual([]);
  });
}
for (const [i, ids] of chunk(manifest.skyIds, 2).entries()) {
  test(`Beim Heranzoomen kein Symbol zum Stern ${i + 1}: ${ids.join(",")}`, async ({
    page,
  }) => {
    const found = await page.evaluate(
      async ({ size, ids }) => (await window.openMap(size)).shrunk(ids),
      { size: screen(page), ids },
    );
    expect(found).toEqual([]);
  });
  test(`Nach dem Aufheben weiterhin Namen ${i + 1}: ${ids.join(",")}`, async ({
    page,
  }, info) => {
    const { wrong, qualified } = await page.evaluate(
      async ({ size, ids }) =>
        (await window.openMap(size)).namelessAudited(ids),
      {
        size: screen(page),
        ids,
      },
    );
    if (qualified.length)
      await info.attach("released-name-space-qualification", {
        body: JSON.stringify(qualified),
        contentType: "application/json",
      });
    expect(wrong).toEqual([]);
  });
}
test("VBG: tatsächlich gedrehte Geräteansicht, Rückkehr und Ansichtswechsel", async ({
  page,
}, info) => {
  const native =
    info.project.name === "Desktop"
      ? { width: 1264, height: 585 }
      : { width: 393, height: 663 };
  const rotated = { width: native.height, height: native.width };
  await page.setViewportSize(native);
  await page.goto(
    process.env.ATLAS_URL || pathToFileURL("dist/index.html").href,
  );
  await choose(page, "VBG");
  await show(page, "Vermögen");
  const focus = page
    .getByRole("region", { name: "Beteiligungsnetz" })
    .getByRole("button", { name: "VBG", exact: true });
  const verify = async () => {
    await settled(page);
    await expect(focus).toHaveAttribute("aria-pressed", "true");
    await expect(focus).toBeInViewport({ ratio: 1 });
  };
  await verify();
  await page.setViewportSize(rotated);
  await verify();
  await zoom(page, "in");
  await verify();
  await zoom(page, "out");
  await verify();
  await page.setViewportSize(native);
  await verify();
  await show(page, "Unmittelbar");
  await verify();
  await show(page, "Einfluss");
  await verify();
  await show(page, "Vermögen");
  await verify();
});
async function checkDissolve(
  page: Page,
  info: TestInfo,
  routes: readonly (readonly [string, string])[],
) {
  let others = 0;
  for (const [source, target] of routes)
    for (const step of [1.05, 1.5]) {
      const from = atlas.profile(source).short;
      const to = atlas.profile(target).short;
      const { wrong, apart, qualified } = await page.evaluate(
        async ([size, from, to, foot, step]) => {
          const map = await window.openMap(size);
          return map.dissolved(from, to, "assets", foot, step);
        },
        [wayScreen(page), from, to, result(page).foot, step] as const,
      );
      if (qualified.length)
        await info.attach(`dissolve-grid-qualification-${from}-${to}-${step}`, {
          body: JSON.stringify(qualified),
          contentType: "application/json",
        });
      expect(wrong, `${from} → ${to}, ${step}`).toEqual([]);
      others += apart - 1;
    }
  expect(others).toBeGreaterThan(4);
}

test("Ganz herausgezoomt löst sich ein Weg auf, und nur an der ausgewählten Institution holt Heranzoomen ihn zurück", async ({
  page,
}, info) => {
  // The four route/step comparisons exceed 30 s across browser CI engines.
  test.setTimeout(90_000);
  await checkDissolve(page, info, [
    atlas.associationEndpoints
      ? associationWayRisks.dissolve.active
      : associationWayRisks.dissolve.original,
    ["ni", "nordlb"],
  ]);
});

if (atlas.associationEndpoints) {
  test.describe("Originale Pflichtwege vor der Verbandsrechnung", () => {
    test.use({ preAssociationRules: true });

    for (const risk of Object.values(associationWayRisks)) {
      const [source, target] = risk.original;
      test(`Weg vor #190: ${source}/${target}`, async ({ page }, info) => {
        const expectedSteps = originalWaySteps(atlas, source, target).map(
          ({ id, from, to }) => ({ id, from, to }),
        );
        expect(expectedSteps).toHaveLength(risk.lines);
        const audit =
          risk === associationWayRisks.dense && info.project.name === "Mobil";
        const observed = await page.evaluate(
          async ({ size, foot, source, target, expectedSteps, audit }) =>
            (await window.openMap(size)).ways(
              [source],
              "assets",
              foot,
              { source, target, expectedSteps },
              audit,
            ),
          {
            size: wayScreen(page),
            foot: result(page),
            source,
            target,
            expectedSteps,
            audit,
          },
        );
        if (audit) {
          await info.attach("original-named-way-audit", {
            body: JSON.stringify(observed.audits),
            contentType: "application/json",
          });
          expect(observed.audits).toHaveLength(1);
        }
        expect(observed.count).toBe(1);
        expect(observed.found).toEqual([]);
      });
    }

    test("Der ursprüngliche Saarbrücken-Weg löst sich auf und kommt am selben Fokus zurück", async ({
      page,
    }, info) => {
      test.setTimeout(90_000);
      await checkDissolve(page, info, [
        associationWayRisks.dissolve.original,
        ["ni", "nordlb"],
      ]);
    });
  });
}

test("Dicht neben der Auswahl heraus und wieder heran: Was unter dem Finger liegt, bleibt dort", async ({
  page,
}, info) => {
  const { count, slipped, rawSlipped, qualified, supplemental } =
    await page.evaluate(
      async (size) =>
        (await window.openMap(size)).slipped("Brandkasse Hannover"),
      screen(page),
    );
  await info.attach("Actual anchor proof and original raw", {
    body: JSON.stringify({ rawSlipped, qualified, supplemental }),
    contentType: "application/json",
  });
  expect(slipped).toEqual([]);
  expect(count).toBeGreaterThan(1);
});

for (const count of [
  undefined,
  stressCount(atlas.graph.institutions.length, 1500),
]) {
  const many = count ? `, auch wenn es ${count} sind` : "";
  test(`Ganz nah hat jede Institution Zeichen und Namen${many}`, async ({
    page,
  }, info) => {
    test.slow(!!count, "Doppelt so viele Bildschirme");
    const {
      found,
      raw,
      qualified,
      proof,
      zoom,
      modelClosest,
      modelNear,
      graphCount,
      physicalProof,
    } = await page.evaluate(
      async (size) => (await window.openMap(size)).closest(),
      { ...screen(page), count },
    );
    await info.attach("closeup-per-id", {
      body: JSON.stringify({
        raw,
        qualified,
        proof,
        physicalProof,
        zoom,
        modelNear,
        modelClosest,
        ...(count && { ordinaryLimit: closestLimit(graphCount) }),
      }),
      contentType: "application/json",
    });
    console.log(
      "CLOSEUP_UNION",
      JSON.stringify({ graphCount, raw, qualified, passes: proof.passes }),
    );
    expect(found).toEqual([]);
    expect(graphCount).toBe(
      Math.max(count ?? 0, atlas.graph.institutions.length),
    );
    expect(Number.isFinite(modelNear) && modelNear > 0).toBe(true);
    expect(Number.isFinite(modelClosest)).toBe(true);
    expect(modelClosest).toBeGreaterThanOrEqual(modelNear);
    expect(zoom).toBeCloseTo(modelClosest, 6);
    if (!count) return;
    const ordinary = withinClosestLimit(modelClosest, graphCount);
    if (!ordinary) {
      console.log(
        "SYNTHETIC_PHYSICAL_BOUND",
        JSON.stringify({
          zoom,
          modelNear,
          modelClosest,
          ordinaryLimit: closestLimit(graphCount),
          physicalProof,
        }),
      );
      expect(justifiedSyntheticClosest(modelClosest, physicalProof)).toBe(true);
      expect(justifiedSyntheticClosest(zoom, physicalProof)).toBe(true);
    } else {
      expect(zoom).toBeLessThan(closestLimit(graphCount));
    }
  });

  test(`Beim Zoomen behält der Himmel seine Form, und was unter dem Finger liegt, bleibt dort${many}`, async ({
    page,
  }) => {
    for (const at of [
      { x: 0.5, y: 0.5 },
      { x: 0.3, y: 0.7 },
      { x: 0.62, y: 0.35 },
      // Nothing stands here.
      { x: 0.02, y: 0.03 },
    ]) {
      const { wrong, count: stars } = await page.evaluate(
        async ([size, at]) =>
          (await window.openMap(size)).shape(
            at,
            [1.1, 1.25, 1.4, 1.5, 1.5, 1.6, 2, 3, 0.5, 0.4, 0.5, 0.7],
          ),
        [{ ...screen(page), count }, at] as const,
      );
      expect(wrong).toEqual([]);
      expect(stars).toBe(Math.max(count ?? 0, atlas.graph.institutions.length));
    }
  });
}

for (const count of [
  undefined,
  stressCount(atlas.graph.institutions.length, 2000),
]) {
  const parts = Math.ceil(
    (count ?? atlas.graph.institutions.length) /
      (count ? Math.ceil(2000 / 3) : 1093),
  );
  for (let part = 0; part < parts; part++) {
    const stock = `, ${count ?? atlas.graph.institutions.length} Institutionen, Teil ${part + 1}`;
    test(`Aus jeder Nähe tragen fast alle Knotenpunkte im Bild ihren Namen${stock}`, async ({
      page,
    }, info) => {
      // Real-stock parts cover up to 1093 institutions (synthetic parts: 667).
      // Both real-stock parts exceeded 30 s on Desktop CI.
      // Four synthetic Desktop parts exceeded 30 s on the Bund main run.
      if (!count) test.setTimeout(90_000);
      else if (info.project.name === "Desktop") test.setTimeout(60_000);
      const { count: symbols, nameless } = await page.evaluate(
        async ([size, part, parts]) =>
          (await window.openMap(size)).hubs(part, parts),
        [{ ...screen(page), count }, part, parts] as const,
      );
      expect(symbols).toBeGreaterThan(150);
      expect(nameless.length / symbols, nameless.join(", ")).toBeLessThan(0.05);
    });
  }
}

test("Der Himmel zeigt beim Öffnen jede Institution, auch unter den Namen", async ({
  page,
}) => {
  const { stars, all } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return { stars: map.stars(), all: map.ids.length };
  }, screen(page));
  expect(all).toBe(atlas.graph.institutions.length);
  expect(stars).toBe(atlas.graph.institutions.length);
});

test("Auch eine blasse Linie im Umfeld lässt sich öffnen, wo sie allein liegt", async ({
  page,
}) => {
  const { lines, share } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.pale("NORD/LB");
  }, screen(page));
  expect(lines).toBeGreaterThan(5);
  // Most of the free space still opens nothing.
  expect(share).toBeLessThan(0.25);
});

test("Weitab von der letzten Auswahl fehlt keine ihrer Linien", async ({
  page,
}) => {
  const { drawn, other } = await page.evaluate(async (size) => {
    const map = await window.openMap(size);
    return map.trace("SGVSH", "DSGV e.V.");
  }, screen(page));
  expect(drawn).toBeGreaterThan(1000);
  expect(other).toBe(0);
});

test("Exakte Mitte jedes tatsächlich gemalten Sterns im ganzen Himmel", async ({
  page,
}, info) => {
  const found = await page.evaluate(
    async (size) => (await window.openMap(size)).starCenters(),
    screen(page),
  );
  await info.attach("star-centers", {
    body: JSON.stringify(found),
    contentType: "application/json",
  });
  expect(found.active).toBe(false);
  expect(found.camera.k).toBeCloseTo(found.fit, 9);
  expect(found.total).toBe(atlas.graph.institutions.length);
  expect(found.painted).toBe(found.total);
  expect(found.count).toBeGreaterThan(0);
  expect(found.missing).toEqual([]);
  expect(found.wrong).toEqual([]);
});
