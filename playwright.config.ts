import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deepStrictEqual } from "node:assert";
import { representativeManifest } from "./tests/representative-manifest.ts";

// The full old corpus remains available without changing its assertions or list.
// A single deterministic manifest is prepared before representative test discovery.
const exhaustive = process.env.ATLAS_ALL_NETS === "1";
const restOnly = process.env.ATLAS_REST_ONLY === "1";
if (!exhaustive && !restOnly && !process.env.ATLAS_REPRESENTATIVE_MANIFEST) {
  const manifest = representativeManifest();
  if (manifest.exact)
    deepStrictEqual(
      JSON.parse(JSON.stringify(manifest)),
      JSON.parse(
        readFileSync("docs/research/qa-216/representative-ec99.json", "utf8"),
      ),
    );
  const dir = mkdtempSync(join(tmpdir(), "atlas-representative-"));
  const file =
    process.env.ATLAS_REPRESENTATIVE_MANIFEST_OUT || join(dir, "manifest.json");
  writeFileSync(file, JSON.stringify(manifest, null, 2));
  process.env.ATLAS_REPRESENTATIVE_MANIFEST = file;
  console.log(
    "ATLAS_MANIFEST",
    JSON.stringify({
      file,
      digest: manifest.digest,
      counts: manifest.counts,
      missing: manifest.missing,
    }),
  );
}
export default defineConfig({
  testMatch: "**/*.spec.ts",
  testIgnore: exhaustive
    ? "**/representative.spec.ts"
    : restOnly
      ? ["**/representative.spec.ts", "**/all-nets.spec.ts"]
      : "**/all-nets.spec.ts",
  // By default only those above five minutes are told.
  reportSlowTests: { max: 10, threshold: 20_000 },
  use: {
    channel: process.env.CHROME_CHANNEL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    offline: !process.env.ATLAS_URL,
    locale: "de-DE",
  },
  projects: [
    { name: "Desktop" },
    {
      name: "Mobil",
      use: { hasTouch: true, viewport: { width: 375, height: 812 } },
    },
    // Every browser on an iPhone runs on WebKit. It is not installed everywhere,
    // so this project only exists where it is asked for, as in the CI.
    ...(process.env.WEBKIT
      ? [
          {
            name: "iPhone",
            // WebKit draws in software. Side by side, tests run out of time.
            workers: 1,
            use: {
              ...devices["iPhone 15"],
              channel: undefined,
              launchOptions: {},
            },
          },
        ]
      : []),
  ],
});
