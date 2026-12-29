/** Classifies the actual composite pixels sampled along a line. */
export function drawnStroke(samples: number[][]) {
  const bright = [...samples].sort((p, q) => q[3] - p[3]);
  const [red, green, blue, most] = bright[Math.floor(bright.length / 20)] ?? [
    0, 0, 0, 0,
  ];
  // Where pieces begin, and how long the longest is. A crossing line or
  // the gap around a name disturbs only a few of them.
  const starts: number[] = [];
  const lengths: number[] = [];
  let [piece, longest] = [0, 0];
  samples.forEach(([, , , alpha], i) => {
    if (alpha > most / 3) {
      if (!piece) {
        starts.push(i / 2);
        lengths.push(0);
      }
      piece += 0.5;
      lengths[lengths.length - 1] = piece;
      longest = Math.max(longest, piece);
    } else piece = 0;
  });
  // A solid arrowhead on a short dashed line can join two dashes. Require
  // three consecutive, short visible pieces on the normal ten-pixel cadence
  // before letting that positive evidence override a single merged piece.
  // Two native 6px dashes plus the 4px gap and 2px raster tolerance cannot
  // explain a much longer solid segment.
  let repeated = 0;
  let unmistakablyDashed = false;
  for (let i = 1; i < starts.length; i++) {
    const spacing = starts[i] - starts[i - 1];
    const short = lengths[i - 1] >= 3 && lengths[i - 1] <= 8;
    repeated = short && spacing >= 8 && spacing <= 12 ? repeated + 1 : 0;
    if (repeated >= 3) unmistakablyDashed = true;
  }
  const periods = starts
    .slice(1)
    .map((at, i) => at - starts[i])
    .sort((p, q) => p - q);
  const period = periods[periods.length >> 1];
  return {
    color: [red, green, blue],
    strength: most,
    dash:
      most < 20
        ? "none"
        : unmistakablyDashed && longest <= 18
          ? "dashed"
          : longest > 14
            ? "solid"
            : period > 7.5
              ? "dashed"
              : "dotted",
  };
}
