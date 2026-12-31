/** Real paint of the exact selected line, not a sampled pixel period. */
export function exactComputedStroke(
  line: { style: string; strokes: { dash: number[] }[] } | undefined,
  evidence: { painted: boolean; hit: boolean } | undefined,
) {
  return (
    !!line &&
    line.style === "computed" &&
    line.strokes.length === 1 &&
    line.strokes[0].dash.length === 2 &&
    line.strokes[0].dash[0] === 6 &&
    line.strokes[0].dash[1] === 4 &&
    evidence?.painted === true &&
    evidence.hit === true
  );
}
