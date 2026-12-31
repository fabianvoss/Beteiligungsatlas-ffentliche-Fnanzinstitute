// Run only on the isolated diagnostic branch with the exact ec99 data activated.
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

test("Diagnose #191: Helaba bei unveränderter Kamera (1,4) lösen", async ({
  page,
}, info) => {
  const digest = createHash("sha256")
    .update(
      JSON.stringify(atlas.graph, (_, v) =>
        typeof v === "bigint" ? v + "n" : v,
      ),
    )
    .digest("hex");
  expect(digest).toBe(
    "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  const size = phone(page)
    ? { width: 393, height: 566 }
    : { width: 1264, height: 418 };
  const got = await page.evaluate(
    async (size) => (await window.openMap(size)).transitionDiagnostic("helaba"),
    size,
  );
  await info.attach("actual transition observations", {
    body: JSON.stringify({ digest, size, ...got }),
    contentType: "application/json",
  });
  expect(got.graphCount).toBe(2197);
  expect(got.before.focus).toBe("helaba");
  expect(got.before.active).toBe(true);
  expect(got.after.active).toBe(false);
  expect(got.before.morph).toBe(0);
  expect(got.after.morph).toBe(0);
  expect(got.before.foot).toBe(0);
  expect(got.after.foot).toBe(0);
  expect(got.before.camera.zoom).toBeCloseTo(1.4, 6);
  expect(got.after.camera).toEqual(got.before.camera);
  const after = new Map(got.after.ordinary.map((item) => [item.id, item]));
  expect(
    got.before.ordinary.filter((item) => after.has(item.id)).length,
  ).toBeGreaterThan(0);
  // Deliberately no assertion of visual identity: this captures the raw witness
  // for review, excluding legitimate selection/neighbor styling separately.
});
