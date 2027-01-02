import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { calculatedLines } from "../src/surroundings.ts";
import { sightNets } from "../src/holdings.tsx";
import {
  cloudOpeningControlErrors,
  cloudOpeningErrors,
} from "./cloud-net-proof.ts";
import { completeMapName, qualifiedSelectedName } from "./selected-name.ts";
import { atlas } from "../src/model.ts";
import type {} from "./all-nets.tsx";
import type {} from "./holdings-native-entry.ts";

/** The real app's opening must retain every station and painted line, even
 * when a dense cloud cannot advertise all individual controls until zooming. */
export async function proveHoldingsCloud(
  page: Page,
  id: string,
  raw: { count: number; expected: number },
  {
    viaDirect = false,
    view = "assets",
  }: { viaDirect?: boolean; view?: "assets" | "influence" } = {},
) {
  const opening = await page.evaluate(() => window.holdingsObserved());
  expect(opening.focus).toBe(id);
  const wanted = calculatedLines(sightNets(id)![view].net);
  const memberIds = [
    ...new Set(wanted.flatMap((l) => [l.source, l.target])),
  ].sort();
  const expected = { lineIds: wanted.map((l) => l.id).sort(), memberIds };
  await test.info().attach("old opening control count and actual cloud", {
    body: JSON.stringify({ raw, opening, expected }),
    contentType: "application/json",
  });
  expect(opening.cloud).toBeDefined();
  const cloud = opening.cloud!;
  expect(cloud.positions.find((p) => p.id === id)?.symbol).toBe(true);
  expect(cloud.controls.length).toBe(raw.count);
  expect(new Set(cloud.controls).size).toBe(raw.count);
  expect(cloud.controls.every((id) => expected.lineIds.includes(id))).toBe(
    true,
  );
  expect(cloud.lines.map((l) => l.id).sort()).toEqual(expected.lineIds);
  expect(expected.lineIds).toHaveLength(raw.expected);
  expect(opening.evidence.members.map((m) => m.id).sort()).toEqual(memberIds);
  expect(opening.evidence.lines.map((l) => l.id).sort()).toEqual(
    expected.lineIds,
  );
  expect(
    cloudOpeningErrors(
      {
        members: memberIds.map((id) => ({ id, name: atlas.profile(id).short })),
        lines: wanted.map((l) => ({ id: l.id })),
      },
      {
        members: opening.evidence.members.map((m) => ({
          id: m.id,
          painted:
            m.painted && cloud.positions.find((p) => p.id === m.id)!.painted,
          symbol: cloud.positions.find((p) => p.id === m.id)!.symbol,
          exact: m.hit,
          rounded: m.hit,
        })),
        lines: cloud.lines,
      },
    ),
  ).toEqual([]);
  // Dense overview overlap may consume an unadvertised line target, never
  // its painted stroke or its independent exact near witness.
  expect(
    cloudOpeningControlErrors(
      {
        members: memberIds.map((id) => ({ id, name: atlas.profile(id).short })),
        lines: wanted.map((l) => ({ id: l.id })),
      },
      cloud.controls,
      opening.evidence,
    ),
  ).toEqual([]);
  // Same native engine, exact data/source, actual viewport and production
  // Picture, with its established individual near audit (including 3×3 hits).
  const { outputFiles } = await build({
    entryPoints: ["tests/all-nets.tsx", "src/style.css"],
    outdir: "unused",
    bundle: true,
    write: false,
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const auditPage = await page.context().newPage();
  try {
    await auditPage.setContent("<!doctype html><div id=root></div>");
    for (const { path, text } of outputFiles)
      await (path.endsWith(".css")
        ? auditPage.addStyleTag({ content: text })
        : auditPage.addScriptTag({ content: text }));
    const got = await auditPage.evaluate(
      async ({ size, expected, id, viaDirect, view }) =>
        (await window.openMap(size)).cloudNetReachability(
          id,
          view,
          expected,
          viaDirect,
        ),
      {
        size: { width: opening.screen.width, height: opening.screen.height },
        expected,
        id,
        viaDirect,
        view,
      },
    );
    await test.info().attach("every actual near cloud detail", {
      body: JSON.stringify(got),
      contentType: "application/json",
    });
    expect(got).toBeDefined();
    const name = atlas.profile(id).short;
    const proof = got!.selectedNameProof;
    if (
      got!.openingErrors.includes("selected name") &&
      proof &&
      qualifiedSelectedName(id, name, proof)
    ) {
      const heading = page
        .getByRole("region", { name: "Kurzvorschau" })
        .getByRole("heading");
      await expect(heading).toBeVisible();
      expect(completeMapName([await heading.innerText()], name)).toBe(true);
      expect(
        got!.openingErrors.filter((error) => error !== "selected name"),
      ).toEqual([]);
    } else expect(got!.openingErrors).toEqual([]);
    expect(got!.camera.k).toBeCloseTo(opening.camera.k, 5);
    expect(got!.camera.x).toBeCloseTo(opening.camera.x, 5);
    expect(got!.camera.y).toBeCloseTo(opening.camera.y, 5);
    expect(got!.positions.map((p) => p.id).sort()).toEqual(memberIds);
    expect(cloud.positions.map((p) => p.id).sort()).toEqual(memberIds);
    for (const p of cloud.positions) {
      const near = got!.positions.find((q) => q.id === p.id)!;
      expect(near.x, p.id).toBeCloseTo(p.x, 5);
      expect(near.y, p.id).toBeCloseTo(p.y, 5);
    }
    expect(got!.pendingMembers).toEqual([]);
    expect(got!.pendingLines).toEqual([]);
    expect(got!.evidence.lines.map(([id]) => id).sort()).toEqual(
      expected.lineIds,
    );
    return new Map(got!.evidence.lines);
  } finally {
    await auditPage.close();
  }
}
