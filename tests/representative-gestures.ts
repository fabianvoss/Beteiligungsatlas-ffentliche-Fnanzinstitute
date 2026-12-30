export type Gesture = "regained" | "back" | "away";
export type GestureObservation = { id: string; gesture: Gesture } & (
  { status: "exercised" } | { status: "skipped"; reason: string }
);

/** Each focus/gesture pair must have exactly one actual observation. */
export function gestureCoverageErrors(
  ids: string[],
  gestures: Gesture[],
  observations: GestureObservation[],
) {
  const errors: string[] = [];
  const pending = new Set(
    ids.flatMap((id) => gestures.map((g) => `${id}/${g}`)),
  );
  for (const observation of observations) {
    const key = `${observation.id}/${observation.gesture}`;
    if (!pending.delete(key)) {
      errors.push(`${key}: duplicate or unexpected observation`);
      continue;
    }
    if (observation.status === "skipped")
      errors.push(`${key}: skipped: ${observation.reason}`);
  }
  for (const key of pending) errors.push(`${key}: no observation`);
  return errors;
}
