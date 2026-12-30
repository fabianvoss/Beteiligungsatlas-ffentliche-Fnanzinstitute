import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { atlas } from "../src/model.ts";
import { phone } from "./controls.ts";

const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
const graphDigest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");

test("Zurück: direct, Bewegung false, 2: svb,svbw,svn", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  expect(phone(page)).toBe(true);
  const part = ["svb", "svbw", "svn"];
  const got = await page.evaluate(
    async ({ size, view, foot, part }) =>
      (await window.openMap(size)).returned(part, view, foot, true),
    {
      size: { width: 393, height: 538, graphDigest },
      view: "direct" as const,
      foot: 103,
      part,
    },
  );
  const serialize = (value: unknown) =>
    JSON.stringify(value, (_, v) => (typeof v === "bigint" ? v + "n" : v));
  await info.attach("svbw-return-trace", {
    body: serialize(got.trace),
    contentType: "application/json",
  });
  for (const report of got.trace) {
    const r = report as Record<string, unknown>;
    // Keep individual log lines bounded; the attached JSON preserves the
    // complete report, including both actual passing controls.
    for (const [phase, value] of Object.entries(r))
      if (phase !== "id")
        console.log(
          "SVBW_RETURN_TRACE " + serialize({ id: r.id, phase, value }),
        );
  }
  console.log(
    "SVBW_RETURN_RESULT " + serialize({ count: got.count, found: got.found }),
  );
  // The unmodified original representative assertion.
  expect(got.count).toBe(part.length);
  expect(got.found).toEqual([]);
  const report = got.trace.find((r) => (r as { id: string }).id === "svbw") as {
    oldTargetWitnesses: {
      id: string;
      before: readonly string[];
      after: readonly string[];
    }[];
    idleTargetWitnesses: {
      id: string;
      before: readonly string[];
      after: readonly string[];
    }[];
  };
  for (const witnesses of [
    report.oldTargetWitnesses,
    report.idleTargetWitnesses,
  ]) {
    const marker = witnesses.find(({ id }) => id === "line:svbw-sv-gebaeude");
    expect(marker?.before).toEqual(Array(4).fill("line:svbw-sv-gebaeude"));
    expect(marker?.after).toEqual(marker?.before);
  }
});
