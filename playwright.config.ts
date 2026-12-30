import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import {
  verifyManifest,
  manifestSeal,
  sealVerifiedManifest,
} from "./tests/representative-seal.ts";
import { representativeManifest } from "./tests/representative-manifest.ts";

// The full corpus remains available for diagnostics; historical lists are archived.
// A single deterministic manifest is prepared before representative test discovery.
const exhaustive = process.env.ATLAS_ALL_NETS === "1";
const restOnly = process.env.ATLAS_REST_ONLY === "1";
const explicitRepresentative = process.env.ATLAS_REPRESENTATIVE === "1";
if (
  (exhaustive && restOnly) ||
  (explicitRepresentative && (exhaustive || restOnly))
)
  throw Error("Choose representative, exhaustive or rest-only, not both");
const representative = !exhaustive && !restOnly;
if (representative) {
  const supplied = process.env.ATLAS_REPRESENTATIVE_MANIFEST;
  const inheritedSeal = process.env.ATLAS_REPRESENTATIVE_MANIFEST_SHA256;
  // Only an actual Playwright worker subprocess may reuse its already-verified
  // parent input. A user-supplied path at the CLI is never a trust signal.
  const worker =
    !!process.send &&
    process.env.TEST_WORKER_INDEX !== undefined &&
    basename(process.argv[1] ?? "") === "workerProcessEntry.js";
  if (worker) {
    if (
      !supplied ||
      !inheritedSeal ||
      manifestSeal(readFileSync(supplied)) !== inheritedSeal
    )
      throw Error(
        "Representative worker manifest differs from verified parent input",
      );
  } else {
    const manifest = representativeManifest();
    if (
      process.env.ATLAS_REQUIRE_FULL_STOCK === "1" &&
      (!process.env.ATLAS_EXPECT_STOCK ||
        manifest.counts.institutions < 2197 ||
        manifest.missing.length)
    )
      throw Error(
        "Full-stock representative coverage incomplete: " +
          manifest.missing.join("; "),
      );
    if (manifest.exact)
      verifyManifest(
        readFileSync("docs/research/qa-216/representative-ec99.json", "utf8"),
        manifest,
      );
    const dir = mkdtempSync(join(tmpdir(), "atlas-representative-"));
    const file =
      supplied ||
      process.env.ATLAS_REPRESENTATIVE_MANIFEST_OUT ||
      join(dir, "manifest.json");
    const bytes = supplied
      ? readFileSync(supplied)
      : Buffer.from(JSON.stringify(manifest, null, 2));
    const seal = sealVerifiedManifest(bytes, manifest);
    if (!supplied) writeFileSync(file, bytes);
    process.env.ATLAS_REPRESENTATIVE_MANIFEST = file;
    process.env.ATLAS_REPRESENTATIVE_MANIFEST_SHA256 = seal;
    console.log(
      "ATLAS_MANIFEST",
      JSON.stringify({
        file,
        digest: manifest.digest,
        counts: manifest.counts,
        coverage: manifest.missing.length
          ? "current stock only; full candidate coverage incomplete"
          : "mandatory identities available; not executed",
        missing: manifest.missing,
        namedCoverage: manifest.namedCoverage,
      }),
    );
  }
}
export default defineConfig({
  testMatch: "**/*.spec.ts",
  // Default: the risk-based sample and all ordinary specs.
  testIgnore: restOnly
    ? ["**/all-nets.spec.ts", "**/representative.spec.ts"]
    : representative
      ? "**/all-nets.spec.ts"
      : "**/representative.spec.ts",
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
