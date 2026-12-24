// A focused net with many neighbors does not fit on one ring. These are its
// other arrangements, all in pixels around the middle of the picture.
import type { Box, Point } from "./layout.ts";

export type Size = { width: number; height: number };
/** A neighbor with what stands beside its symbol. */
export type Card = {
  id: string;
  name: Size;
  figures: (Size & { id: string })[];
};

const narrow = (width: number) => width <= 880;

/** More neighbors than one ring holds with their names and figures. */
export function isDense(count: number, width: number) {
  return count >= (narrow(width) ? 9 : 15);
}

/**
 * How many columns stand on each side of the focused institution, how wide a
 * name may become there and how wide the middle stays for the lines.
 * Undefined if not every neighbor gets a readable place.
 */
export function columnCount(count: number, view: Size, symbol: number) {
  const phone = narrow(view.width);
  const corridor = phone
    ? Math.max(40, view.width * 0.11)
    : Math.min(140, view.width * 0.085);
  const gap = phone ? 0 : 12;
  const margin = phone ? 4 : 16;
  const perSide = Math.ceil(count / 2);
  // A phone has room for one column, and narrower cards for more rows.
  for (let each = 1; each <= (phone ? 1 : 3); each++) {
    const rows = Math.ceil(perSide / each);
    if (rows * (phone ? 40 : 50) > view.height) continue;
    const room = Math.floor(
      Math.min(
        190,
        (view.width / 2 - margin - corridor - (each - 1) * gap) / each -
          symbol -
          6,
      ),
    );
    if (room >= 90) return { each, room, corridor, gap };
  }
}

/**
 * Both sides of the focused institution filled from the top, in turns. Each
 * symbol faces the middle, its name and figures stand outward.
 */
export function columns(
  cards: Card[],
  view: Size,
  symbol: number,
  { each, room, corridor, gap }: NonNullable<ReturnType<typeof columnCount>>,
) {
  const text = ({ name, figures }: Card) =>
    figures.reduce((sum, f) => sum + f.height + 1, name.height);
  const height = (card: Card) => Math.max(symbol, text(card));
  const places = new Map<
    string,
    { symbol: Point; name: Point; figures: Point[] }
  >();
  for (const side of [-1, 1]) {
    const own = cards.filter((_, i) => i % 2 === (side < 0 ? 0 : 1));
    if (!own.length) continue;
    let tops: number[];
    if (each === 1) {
      const used = own.reduce((sum, card) => sum + height(card), 0);
      const between = Math.min(36, (view.height - used) / own.length);
      if (between < 1) return;
      let y = -(used + between * (own.length - 1)) / 2;
      tops = own.map((card) => {
        const top = y;
        y += height(card) + between;
        return top + height(card) / 2;
      });
    } else {
      // The columns stand staggered, so the lines to the outer ones pass
      // between the cards of the inner ones.
      const rows = Math.ceil(own.length / each);
      const pitch = Math.min(84, view.height / (rows + (each - 1) / each));
      if (own.some((card) => height(card) > pitch - 2)) return;
      tops = own.map(
        (_, i) =>
          (Math.floor(i / each) - (rows - 1) / 2) * pitch +
          ((i % each) - (each - 1) / 2) * (pitch / each),
      );
    }
    own.forEach((card, i) => {
      const inner =
        corridor + (each === 1 ? 0 : i % each) * (symbol + 6 + room + gap);
      const x = side * (inner + symbol / 2);
      const beside = (width: number) => side * (inner + symbol + 6 + width / 2);
      let y = tops[i] - text(card) / 2;
      const next = ({ width, height }: Size) => {
        const point = { x: beside(width), y: y + height / 2 };
        y += height + 1;
        return point;
      };
      places.set(card.id, {
        symbol: { x, y: tops[i] },
        name: next(card.name),
        figures: card.figures.map(next),
      });
    });
  }
  return { places, corridor };
}

/** Where `count` symbols stand on up to three ellipses, evenly spread. */
export function rings(count: number, view: Size, symbol: number) {
  const rx = view.width / 2 - symbol / 2 - 6,
    ry = view.height / 2 - symbol / 2 - 4;
  // Points along one ellipse, close enough to measure its length.
  const steps = 360;
  // Angles start at the top.
  const at = (scale: number, angle: number) => ({
    x: rx * scale * Math.sin(angle),
    y: -ry * scale * Math.cos(angle),
  });
  const lengths = (scale: number) => {
    let sum = 0;
    return Array.from({ length: steps + 1 }, (_, i) => {
      const a = at(scale, (2 * Math.PI * i) / steps),
        b = at(scale, (2 * Math.PI * Math.max(0, i - 1)) / steps);
      return (sum += Math.hypot(a.x - b.x, a.y - b.y));
    });
  };
  let scales = [1];
  for (const next of [[1], [1, 0.66], [1, 0.72, 0.46], [1, 0.78, 0.56, 0.34]]) {
    scales = next;
    const total = next.reduce((sum, s) => sum + lengths(s)[steps], 0);
    // The fourth ellipse comes close to the middle, so it is the last resort.
    if (total / count >= symbol + (next.length < 3 ? 12 : 2)) break;
  }
  const measured = scales.map(lengths);
  const total = measured.reduce((sum, l) => sum + l[steps], 0);
  let left = count;
  return scales.flatMap((scale, ring) => {
    const own =
      ring === scales.length - 1
        ? left
        : Math.round((count * measured[ring][steps]) / total);
    left -= own;
    return Array.from({ length: own }, (_, i) => {
      // Neighboring ellipses start half a step apart.
      const share = (i + (ring % 2 ? 0 : 0.5)) / own;
      const step = measured[ring].findIndex(
        (l) => l >= share * measured[ring][steps],
      );
      return at(scale, (2 * Math.PI * step) / steps);
    });
  });
}

/** How far two rectangles reach into each other. */
export function covered(a: Box, b: Box) {
  const x = (a.width + b.width) / 2 + 1 - Math.abs(a.x - b.x);
  const y = (a.height + b.height) / 2 + 1 - Math.abs(a.y - b.y);
  return x > 0 && y > 0 ? x * y : 0;
}

/**
 * The figure where it usually stands on its line, or else the nearest free
 * place along the line.
 */
export function placeFigure(
  usual: Point,
  size: Size,
  from: Point,
  to: Point,
  taken: Box[],
) {
  // Where nothing is free, rather overlap at the rim than hide the middle,
  // which is where it is tapped.
  // A pixel to spare: at the very edge, rounding decides which one is tapped.
  const hides = (p: Point, box: Box) =>
    Math.abs(p.x - box.x) <= box.width / 2 + 1 &&
    Math.abs(p.y - box.y) <= box.height / 2 + 1;
  const cost = (p: Point) =>
    taken.reduce(
      (sum, box) =>
        sum + covered({ ...p, ...size }, box) + (hides(p, box) ? 1e6 : 0),
      0,
    );
  let best = usual,
    least = cost(usual);
  // Ever farther from the middle of the line, to both sides in turn.
  for (let step = 0; least && step < 28; step++) {
    const share = 0.5 + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 0.025;
    const p = {
      x: from.x + (to.x - from.x) * share,
      y: from.y + (to.y - from.y) * share,
    };
    if (cost(p) < least) [best, least] = [p, cost(p)];
  }
  return best;
}

/**
 * Places for all figures at once where none covers another or what is taken,
 * for when they can't find them one after another. Undefined if there are none.
 */
export function placeFigures(
  figures: { size: Size; from: Point; to: Point }[],
  taken: Box[],
) {
  const options = figures.map(({ size, from, to }) => {
    const places: Box[] = [];
    // Nearest to the middle of the line first.
    for (let step = 0; step < 71; step++) {
      const share = 0.5 + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 0.01;
      const place = {
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share,
        ...size,
      };
      if (taken.every((box) => !covered(place, box))) places.push(place);
    }
    return places;
  });
  const found = new Map<number, Box>();
  // Dead ends can multiply; give up rather than hold up the picture.
  let tries = 20000;
  function fill(open: [number, Box[]][]): boolean {
    if (!open.length) return true;
    // The figure with the fewest places left goes first.
    const [index, places] = open.reduce((a, b) =>
      b[1].length < a[1].length ? b : a,
    );
    for (const place of places) {
      if (!tries--) return false;
      found.set(index, place);
      const rest = open.flatMap(([i, others]): [number, Box[]][] =>
        i === index
          ? []
          : [[i, others.filter((other) => !covered(other, place))]],
      );
      if (rest.every(([, others]) => others.length) && fill(rest)) return true;
    }
    return false;
  }
  if (!fill(options.map((places, i) => [i, places]))) return;
  return figures.map((_, i) => found.get(i)!);
}
