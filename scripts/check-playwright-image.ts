/**
 * Passt das Container-Image der CI zur Playwright-Version des Projekts?
 * Die Browser stecken im Image, die Version bestimmt das Lockfile.
 *
 *   node scripts/check-playwright-image.ts [Versionsvermerk des Images]
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

/** Playwright records the version its image was built for here. */
const note = process.argv[2] ?? "/ms-playwright/.docker-info";
const { version } = createRequire(import.meta.url)(
  "@playwright/test/package.json",
) as { version: string };

let image: unknown;
try {
  image = JSON.parse(readFileSync(note, "utf8")).driverVersion;
} catch {
  // Reported below like a note without a version.
}

if (image !== version) {
  console.error(
    (typeof image === "string"
      ? `Das Playwright-Image hat Version ${image}, das Projekt nutzt ${version}.`
      : `Kein Playwright-Image: ${note} nennt keine Version. Das Projekt nutzt ${version}.`) +
      `\nIn .github/workflows/pages.yml das Image mcr.microsoft.com/playwright:v${version}-noble samt Digest eintragen.`,
  );
  process.exit(1);
}
console.log(`Playwright-Image und Projekt nutzen Version ${version}.`);
