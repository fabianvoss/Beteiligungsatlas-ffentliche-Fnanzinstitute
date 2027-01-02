// Brings a finished frame to the two layers of the map, and lets symbols and
// names fade in and out from frame to frame. Whatever it draws, the frame tells.
import {
  chosen,
  ends,
  highlightedLine,
  isOwn,
  remote,
  visible,
  type Frame,
  type Item,
} from "./frame.ts";
import { cloudGlows, cloudStarRadius } from "./cloud-render.ts";
import { figureFont, lineHeight, nameFont, rowBox } from "./lettering.ts";
import type { Line } from "./lines.ts";
import {
  center,
  clamp,
  mix,
  overlaps,
  passage,
  smooth,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import type { Sprites } from "./sprites.tsx";
import {
  symbolFrom,
  symbolFull,
  symbolSizes,
  wayStrokeWidth,
} from "./sizes.ts";
import { glow, relationshipColors, symbolBodyRadius } from "./symbols.ts";

/** A figure takes the color of its line, a little lighter. */
const figureColors = Object.fromEntries(
  Object.entries(relationshipColors).map(([kind, color]) => [
    kind,
    "#" +
      [1, 3, 5]
        .map((i) =>
          Math.round(mix(parseInt(color.slice(i, i + 2), 16), 255, 0.42)),
        )
        .map((v) => v.toString(16).padStart(2, "0"))
        .join(""),
  ]),
);

const minimumArrowLength = 70;
const textOutlineWidth = 3.5;
const filterOpacity = (item: Item) =>
  item.highlight === "faded" ? 0.18 : item.highlight === "near" ? 0.55 : 1;
/** Fade both the star and the symbol into the top and bottom edges. */
const starOpacity = ({ y, alpha }: Item, height: number) =>
  alpha * smooth(Math.min(y, height - y) / 22);

/** The part of the canvas outside the device pixels touched by a symbol body. */
function outsideSymbol(
  { x, y }: Point,
  radius: number,
  ratio: number,
  { width, height }: Frame["screen"],
) {
  const clip = new Path2D();
  clip.rect(0, 0, width, height);
  const cx = x * ratio;
  const cy = y * ratio;
  const r = radius * ratio;
  for (let row = Math.floor(cy - r); row < Math.ceil(cy + r); row++) {
    const dy = Math.max(row - cy, cy - row - 1, 0);
    const half = Math.sqrt(r * r - dy * dy);
    const left = Math.floor(cx - half);
    const right = Math.ceil(cx + half);
    clip.rect(left / ratio, row / ratio, (right - left) / ratio, 1 / ratio);
  }
  return clip;
}

/**
 * The head of an arrow that ends so many pixels before `to`, and before the
 * name there.
 */
function arrow(
  path: Path2D,
  from: Point,
  to: Point,
  clearance: number,
  name?: Rect,
  least = minimumArrowLength,
) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (d < least) return;
  const met = name && passage(from, to, name);
  if (met) clearance = Math.max(clearance, d * (1 - met[0]) + 4);
  const ux = (to.x - from.x) / d,
    uy = (to.y - from.y) / d;
  const x = to.x - ux * clearance,
    y = to.y - uy * clearance;
  path.moveTo(x - ux * 7 - uy * 4, y - uy * 7 + ux * 4);
  path.lineTo(x, y);
  path.lineTo(x - ux * 7 + uy * 4, y - uy * 7 - ux * 4);
}

/** The two layers of the map, one above the other. */
export class Painter {
  /** Lines and clouds, and above them symbols, names and figures. */
  private below: CanvasRenderingContext2D;
  private above: CanvasRenderingContext2D;
  /** How many pixels of the screen make up one of the picture. */
  private ratio = 1;
  private sprites?: Sprites;
  /**
   * How large the symbol of an institution is drawn, as it grows and shrinks,
   * and how far its name has faded in.
   */
  private seen = new Map<string, { size: number; name: number }>();

  constructor(
    below: CanvasRenderingContext2D,
    above: CanvasRenderingContext2D,
  ) {
    this.below = below;
    this.above = above;
  }

  /** Before that, only lines are drawn. */
  dress(sprites: Sprites) {
    this.sprites = sprites;
  }

  /** Empties both layers for a picture of this size. */
  size(width: number, height: number, ratio: number) {
    this.ratio = ratio;
    for (const { canvas } of [this.below, this.above]) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
  }

  /**
   * Whether a name has not faded out yet. Without a place it isn't drawn any
   * more, but if it gets one again by then, it goes on from there.
   */
  shows(id: string) {
    return !!this.seen.get(id)?.name;
  }

  /**
   * Draws a frame and says whether something still fades in or out. In one
   * step, that gets on by this part of its whole way at most.
   */
  paint(frame: Frame, step: number) {
    const { below, above, sprites } = this;
    const { items, labels, figures } = frame;
    const { width, height } = frame.screen;
    let fading = false;
    const fade = (from: number, to: number, most = step) => {
      if (from === to) return to;
      fading = true;
      return from + clamp(to - from, -most, most);
    };
    const { large } = symbolSizes(frame.screen.narrow);
    for (const item of items) {
      let state = this.seen.get(item.id);
      if (!state) this.seen.set(item.id, (state = { size: 0, name: 0 }));
      state.size = item.growing
        ? item.size
        : fade(state.size, item.size, step * large);
      state.name = fade(state.name, labels.has(item) ? 1 : 0);
    }

    for (const layer of [below, above]) {
      layer.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      layer.clearRect(0, 0, width, height);
    }
    this.lines(frame);
    // No line runs through a name or a figure.
    below.globalCompositeOperation = "destination-out";
    below.fillStyle = "black";
    const erase = (b: Rect, alpha: number) => {
      below.globalAlpha = alpha;
      below.beginPath();
      below.roundRect(b.left, b.top, b.right - b.left, b.bottom - b.top, 4);
      below.fill();
    };
    for (const [item, box] of labels)
      erase(
        box,
        item.alpha * filterOpacity(item) * this.seen.get(item.id)!.name,
      );
    for (const box of figures) erase(box, 1);
    for (const box of frame.headings ?? []) erase(box, box.alpha);
    if (!sprites) {
      below.globalCompositeOperation = "source-over";
      return fading;
    }
    this.haze(frame, sprites);
    this.cloudHaze(frame, sprites);
    // The net fades out at the top and bottom, as it goes on beyond.
    below.globalCompositeOperation = "destination-out";
    below.globalAlpha = 1;
    const rim = 32;
    for (const [edge, inner] of [
      [0, rim],
      [height, height - rim],
    ]) {
      const fade = below.createLinearGradient(0, edge, 0, inner);
      fade.addColorStop(0, "black");
      fade.addColorStop(1, "transparent");
      below.fillStyle = fade;
      below.fillRect(0, Math.min(edge, inner), width, rim);
    }
    below.globalCompositeOperation = "source-over";
    const { camera, sky } = frame;
    // Coming closer, the stars grow a little.
    const swell = clamp((camera.k / sky.fit) ** 0.3, 1, 1.8);
    for (let i = items.length - 1; i >= 0; i--)
      this.star(items[i], frame, sprites, swell);
    this.texts(frame);
    return fading;
  }

  /** Clouds where the sky is dense, fading as one comes closer. */
  private haze(
    { camera, screen, sky, morph, highlight }: Frame,
    { clouds }: Sprites,
  ) {
    const { below } = this;
    const zoom = camera.k / sky.fit;
    const haze = sky.sparse
      ? 0
      : (1 - morph) * (1 - smooth(Math.log(zoom / 1.5) / Math.log(5)));
    if (haze <= 0.01) return;
    below.globalCompositeOperation = "destination-over";
    const middle = {
      x: screen.width / 2,
      y: (screen.height - screen.foot) / 2,
    };
    for (const cloud of sky.clouds) {
      const x = (cloud.x - camera.x) * camera.k + middle.x,
        y = (cloud.y - camera.y) * camera.k + middle.y;
      const r = cloud.r * camera.k;
      below.globalAlpha = cloud.alpha * haze * (highlight ? 0.45 : 1);
      below.drawImage(clouds[cloud.warm ? 1 : 0], x - r, y - r, 2 * r, 2 * r);
    }
  }

  /** The colored outline follows the cloud and fades into the near map. */
  private cloudHaze(frame: Frame, sprites: Sprites) {
    const active = chosen(frame);
    if (!active?.clouds) return;
    const { below } = this;
    const { camera, morph, positions, institutions, screen } = frame;
    const zoom = camera.k / active.k0;
    const alpha = morph * morph * (1 - smooth((zoom - 1.4) / 2.6));
    if (alpha <= 0.01) return;
    const focus = positions.get(active.id)!;
    below.globalCompositeOperation = "destination-over";
    below.globalAlpha = alpha;
    for (const { id, at, rx, ry } of cloudGlows(active.clouds)) {
      const x = focus.x + at.x * zoom;
      const y = focus.y + at.y * zoom;
      const w = rx * zoom;
      const h = ry * zoom;
      if (
        x + w < 0 ||
        x - w > screen.width ||
        y + h < 0 ||
        y - h > screen.height
      )
        continue;
      below.drawImage(
        sprites.glows.get(institutions.get(id)!.kind)!,
        x - w,
        y - h,
        2 * w,
        2 * h,
      );
    }
  }

  /** Names and figures. */
  private texts({ labels, figures, headings, screen }: Frame) {
    const { above: ctx } = this;
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const write = (
      text: string,
      x: number,
      y: number,
      color: string,
      outline?: Path2D,
    ) => {
      ctx.strokeStyle = "#06070ce6";
      ctx.lineWidth = textOutlineWidth;
      if (outline) {
        ctx.save();
        ctx.clip(outline, "evenodd");
      }
      ctx.strokeText(text, x, y);
      if (outline) ctx.restore();
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };
    for (const [item, box] of labels) {
      const { name, size } = this.seen.get(item.id)!;
      ctx.globalAlpha = item.alpha * name * filterOpacity(item);
      ctx.textAlign = box.align;
      const x =
        box.align === "left"
          ? box.left + 2
          : box.align === "right"
            ? box.right - 2
            : (box.left + box.right) / 2;
      const radius = symbolBodyRadius(size);
      const outline =
        size >= symbolFull &&
        starOpacity(item, screen.height) > 0 &&
        overlaps(square(item, radius + textOutlineWidth / 2), {
          ...box,
          bottom: box.top + box.lines.length * lineHeight.name,
        })
          ? outsideSymbol(item, radius, this.ratio, screen)
          : undefined;
      ctx.font = nameFont;
      box.lines.forEach((line, i) =>
        write(line, x, box.top + (i + 0.5) * lineHeight.name, "#fff", outline),
      );
      ctx.font = figureFont;
      box.rows.forEach(({ text, line }, i) =>
        write(
          text,
          x,
          center(rowBox(box, i)).y,
          line ? figureColors[line.kind] : "#a9b0c6",
        ),
      );
    }
    ctx.globalAlpha = 1;
    ctx.font = figureFont;
    ctx.textAlign = "center";
    for (const figure of figures) {
      const { x, y } = center(figure);
      write(figure.text, x, y, figureColors[figure.line.kind]);
    }
    for (const heading of headings ?? []) {
      const { x, y } = center(heading);
      const color = heading.color ?? "#c5d0ed";
      if (heading.leader) {
        const { x: toX, y: toY } = heading.leader;
        const dx = toX - x;
        const dy = toY - y;
        const length = Math.hypot(dx, dy);
        const start = Math.min(
          (heading.right - x + 2) / Math.abs(dx),
          9 / Math.abs(dy),
        );
        if (start * length + 5 < length) {
          ctx.globalAlpha = heading.alpha * 0.55;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(x + dx * start, y + dy * start);
          ctx.lineTo(toX - (4 * dx) / length, toY - (4 * dy) / length);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.globalAlpha = heading.alpha;
      write(heading.text, x, y, color);
    }
    if (headings?.length) ctx.globalAlpha = 1;
  }

  private star(item: Item, frame: Frame, sprites: Sprites, swell: number) {
    const { above: ctx } = this;
    const { sky, institutions, selection, focusing, morph, names } = frame;
    const { width, height } = frame.screen;
    const active = chosen(frame);
    const { x, y, id } = item;
    const opacity = filterOpacity(item);
    const alpha = opacity * starOpacity(item, height);
    const { size } = this.seen.get(id)!;
    // Growing, the light of a star turns into its symbol.
    const symbol = smooth((size - symbolFrom) / (symbolFull - symbolFrom));
    const { kind } = institutions.get(id)!;
    const isFocus = id === selection?.id;
    const own = active && (isFocus || active.members.has(id));
    const degree = sky.degree(id);
    // In the sky those of the selection are only a little brighter.
    const lit =
      isFocus || selection?.members.has(id) ? frame.light * (1 - focusing) : 0;
    const dot = 1 - symbol;
    // Around a selection, no pale point stands on a name. The sky shows all.
    const covered = () => {
      if (!active || morph < 0.5) return false;
      const box = square(item, 4);
      return names.some((name) => overlaps(box, name));
    };
    if (dot > 0 && (own || !covered())) {
      const star =
        Math.min(14, 3 + 1.3 * Math.sqrt(degree)) *
        swell *
        clamp(width / 500, 0.95, 1.15) *
        (institutions.size > 900 ? 0.8 : 1) *
        (1 + 0.5 * lit);
      const r =
        own && !isFocus
          ? mix(
              star,
              active.clouds?.opens.has(id) ? cloudStarRadius(id) : 7,
              morph,
            )
          : star;
      const light = sprites.stars.get(kind)!;
      // The less connected shine less from afar.
      ctx.globalAlpha = alpha * dot * (degree <= 1 && !own ? 0.75 : 1);
      ctx.drawImage(light, x - r, y - r, 2 * r, 2 * r);
      if (lit > 0.01) {
        ctx.globalAlpha = opacity * lit * dot * 0.8;
        ctx.drawImage(light, x - r, y - r, 2 * r, 2 * r);
      }
    }
    if (symbol > 0) {
      const d = size * glow;
      ctx.globalAlpha = alpha * symbol;
      ctx.drawImage(sprites.symbols.get(kind)!, x - d / 2, y - d / 2, d, d);
    }
    const ring = (radius: number, dash: number[]) => {
      ctx.strokeStyle = "white";
      ctx.lineWidth = 1.5;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    if (isFocus && focusing > 0) {
      ctx.globalAlpha = focusing;
      ring((size > symbolFrom ? size / 2 : 8) + 4, []);
    } else if (active && id === frame.shown.previous) {
      ctx.globalAlpha = 0.6 * alpha;
      ring((size > symbolFrom ? size / 2 : 7) + 4, [3, 4]);
    }
  }

  private lines(frame: Frame) {
    const { below: ctx } = this;
    const { camera, clear, labels, morph, positions, screen, shown, sky } =
      frame;
    const { focusing, light, selection, highlight } = frame;
    const active = chosen(frame);
    const near = sky.sparse
      ? 1
      : smooth(Math.log(camera.k / sky.fit) / Math.log(7));
    // From afar the lines are so faint that the shape speaks.
    const alphas = {
      base: mix(0.045, sky.few ? 0.7 : 0.3, near),
      orbit: mix(0.13, sky.few ? 0.7 : 0.36, near),
      pale: 0.13,
      faint: 0.035,
      told: 0.34,
      among: 0.36,
    };
    type Role = keyof typeof alphas;
    const paths = new Map<string, { role: Role; line: Line; path: Path2D }>();
    let among = 0;
    const { small, large } = symbolSizes(screen.narrow);
    const names = new Map([...labels].map(([{ id }, label]) => [id, label]));
    const focus = selection && positions.get(selection.id)!;
    for (const line of shown.recorded) {
      const { source, target } = line;
      if (highlight && !highlightedLine(line, highlight)) continue;
      // The lines of the selection are drawn on top.
      if (active && isOwn(line, active)) continue;
      const [a, b] = ends(line, frame);
      if (!visible(a, b, screen)) continue;
      let role: Role;
      if (!active || morph < 0.5)
        role =
          sky.degree(source) === 1 || sky.degree(target) === 1
            ? "orbit"
            : "base";
      else if (
        !shown.calculated &&
        active.members.has(source) &&
        active.members.has(target)
      ) {
        role = "among";
        among++;
      } else if (Math.max(clear.get(source)!, clear.get(target)!) > 0.5)
        role = "told";
      // Lines through the middle would cross the names.
      else role = remote(focus!, a, b, frame) ? "pale" : "faint";
      const key = role + line.kind;
      let group = paths.get(key);
      if (!group) paths.set(key, (group = { role, line, path: new Path2D() }));
      const { path } = group;
      path.moveTo(a.x, a.y);
      path.lineTo(b.x, b.y);
      // Where one looks closely, lines tell whom they lead to.
      if (
        role === "among" ||
        role === "told" ||
        ((role === "base" || role === "orbit") && near > 0.7)
      ) {
        const size = this.seen.get(target)?.size ?? 0;
        arrow(
          path,
          a,
          b,
          size > symbolFrom ? size / 2 + 3 : 9,
          names.get(target),
        );
      }
    }
    if (among > 12) alphas.among = 0.2;
    ctx.lineWidth = 1;
    const cloud = active?.clouds
      ? morph * (1 - smooth((camera.k / active.k0 - 1) / 2))
      : 0;
    for (const { role, line, path } of paths.values()) {
      ctx.globalAlpha = highlight
        ? Math.min(0.55, alphas[role] * 2.3)
        : alphas[role] * mix(1, 0.1, cloud);
      ctx.strokeStyle = relationshipColors[line.kind];
      ctx.stroke(path);
    }
    if (!selection || highlight) return;

    // The lines of the selection shine, and faintly still after leaving it.
    const alpha = mix(0.65 * light, 0.85, focusing);
    if (alpha < 0.02) return;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = mix(
      active ? 1.4 : 1.8,
      selection.way ? wayStrokeWidth : 1.2,
      morph,
    );
    // In a cloud overview, neighboring heads at the focus would overprint
    // each other. Their strokes all remain visible, and close views show
    // the head of every individual relationship again.
    const overview =
      active?.clouds?.clouds.length && camera.k / active.k0 < 1.7;
    const shownHeads: number[] = [];
    const headSpace = Math.cos(0.3);
    for (const line of selection.lines) {
      const [from, to] = ends(line, frame);
      if (!visible(from, to, screen)) continue;
      const cloudOther =
        active &&
        selection.clouds &&
        selection.clouds.opens.has(
          line.source === selection.id ? line.target : line.source,
        );
      if (cloudOther) {
        const other = line.source === selection.id ? line.target : line.source;
        const size = this.seen.get(other)?.size ?? 0;
        ctx.globalAlpha =
          alpha *
          mix(
            1,
            mix(
              0.18,
              1,
              smooth((size - symbolFrom) / (symbolFull - symbolFrom)),
            ),
            morph,
          );
      } else if (active && selection.clouds) ctx.globalAlpha = alpha;
      ctx.strokeStyle = relationshipColors[line.kind];
      ctx.setLineDash(
        line.style === "computed"
          ? [6, 4]
          : line.style === "unproven"
            ? [1, 4]
            : [],
      );
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (active && morph > 0.5) {
        if (
          overview &&
          line.target === selection.id &&
          line.source !== selection.id &&
          Math.hypot(from.x - to.x, from.y - to.y) >= minimumArrowLength
        ) {
          const angle = Math.atan2(from.y - to.y, from.x - to.x);
          if (shownHeads.some((shown) => Math.cos(shown - angle) > headSpace))
            continue;
          shownHeads.push(angle);
        }
        const head = new Path2D();
        arrow(
          head,
          from,
          to,
          (line.target === selection.id
            ? large / 2 + 5
            : cloudOther
              ? Math.max(
                  cloudStarRadius(line.target),
                  (this.seen.get(line.target)?.size ?? 0) / 2,
                )
              : small / 2) + 2,
          names.get(line.target),
          selection.way && 40,
        );
        ctx.stroke(head);
      }
    }
  }
}
