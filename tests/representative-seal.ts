import { deepStrictEqual } from "node:assert/strict";
import { createHash } from "node:crypto";
export function verifyManifest<T>(contents: string, expected: T): T {
  const actual = JSON.parse(contents);
  deepStrictEqual(
    actual,
    JSON.parse(JSON.stringify(expected)),
    "External representative manifest differs from fresh deterministic generation",
  );
  return actual;
}
export function manifestSeal(contents: string) {
  return createHash("sha256").update(contents).digest("hex");
}
