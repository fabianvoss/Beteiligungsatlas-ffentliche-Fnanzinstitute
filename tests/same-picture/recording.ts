// Writes down what is drawn instead of drawing it. A path doesn't tell what is
// in it, so that is written down as well.
import { segments, type Item, type Path } from "./difference.ts";

const paths = new WeakMap<object, Path>();
const pathOf = (key: object) => {
  let path = paths.get(key);
  if (!path) paths.set(key, (path = { ops: "", at: [] }));
  return path;
};
/** What a command says, by the names under which its numbers are reported. */
const commands: Record<string, string[]> = {
  clearRect: ["x", "y", "width", "height"],
  fillRect: ["x", "y", "width", "height"],
  fillText: ["text", "x", "y"],
  strokeText: ["text", "x", "y"],
  drawImage: ["image", "x", "y", "width", "height"],
  fill: [],
  stroke: [],
};
/** These only read or change what `state` and `transform` tell. */
const harmless = new Set(
  (
    "constructor setTransform resetTransform transform scale " +
    "rotate translate getTransform setLineDash getLineDash measureText " +
    "isContextLost getContextAttributes createLinearGradient"
  ).split(" "),
);
type Context = CanvasRenderingContext2D;

const fades = new WeakMap<object, unknown[]>();
const color = (style: Context["fillStyle"]) =>
  typeof style === "string" ? style : JSON.stringify(fades.get(style));
/** Only what this command uses: the rest changes nothing in the picture. */
function state(ctx: Context, op: string): Item {
  const { a, b, c, d, e, f } = ctx.getTransform();
  const all: Item = { transform: [a, b, c, d, e, f] };
  if (op === "clearRect" || op === "clip") return all;
  all.alpha = ctx.globalAlpha;
  all.blend = ctx.globalCompositeOperation;
  all.effects = [ctx.filter, ctx.shadowBlur, ctx.shadowColor];
  if (op.startsWith("fill")) all.color = color(ctx.fillStyle);
  if (op.startsWith("stroke")) {
    all.color = color(ctx.strokeStyle);
    all.line = [ctx.lineWidth, ctx.lineJoin, ctx.lineCap, ctx.miterLimit];
    all.dash = [ctx.lineDashOffset, ...ctx.getLineDash()];
  }
  if (op.endsWith("Text"))
    all.font = [
      ctx.font,
      ctx.letterSpacing,
      ctx.textAlign,
      ctx.textBaseline,
    ].join(" ");
  return all;
}

/** From now on, all paths and fades of the page tell what is in them. */
export function readablePaths() {
  const { prototype } = Path2D;
  for (const name of Object.getOwnPropertyNames(prototype))
    if (name !== "constructor")
      Object.assign(prototype, { [name]: builder(name) });
  const { addColorStop } = CanvasGradient.prototype;
  CanvasGradient.prototype.addColorStop = function (at, color) {
    fades.get(this)?.push(at, color);
    addColorStop.call(this, at, color);
  };
}
/** Keeps what is unknown from going unnoticed. */
const unknown = (name: string) => () => {
  throw Error(`${name} schreibt das Vergleichswerkzeug noch nicht mit.`);
};
const builder = (name: string) =>
  name in segments
    ? function (this: object, ...at: number[]) {
        const path = pathOf(this);
        path.ops += segments[name][0];
        // Whether an arc runs backwards is left out by most.
        if (name === "arc") at[5] = Number(at[5] ?? 0);
        for (const n of at) path.at.push(n);
      }
    : unknown(name);

/**
 * Lets a canvas report its commands. `named` gives an image a name that is the
 * same in both states.
 */
export function record(
  canvas: HTMLCanvasElement,
  layer: string,
  named: (image: unknown) => string,
  report: (command: Item) => void,
) {
  const ctx = canvas.getContext("2d")!;
  const clipped: boolean[] = [];
  const own: Record<string, unknown> = {
    beginPath: () => paths.delete(ctx),
    save() {
      prototype.save.call(ctx);
      clipped.push(false);
    },
    restore() {
      prototype.restore.call(ctx);
      if (clipped.pop()) report({ op: "restore", layer });
    },
    clip(path: Path2D, rule: CanvasFillRule) {
      if (!(path instanceof Path2D) || rule !== "evenodd") unknown("clip")();
      if (clipped.length) clipped[clipped.length - 1] = true;
      const { ops, at } = pathOf(path);
      report({
        op: "clip",
        layer,
        path: { ops, at: [...at] },
        rule,
        ...state(ctx, "clip"),
      });
    },
    createLinearGradient(...at: [number, number, number, number]) {
      const fade = prototype.createLinearGradient.apply(ctx, at);
      fades.set(fade, at);
      return fade;
    },
  };
  const { prototype } = CanvasRenderingContext2D;
  for (const name of Object.getOwnPropertyNames(prototype)) {
    const { value } = Object.getOwnPropertyDescriptor(prototype, name)!;
    if (typeof value !== "function" || name in own || harmless.has(name))
      continue;
    const words = commands[name];
    own[name] = words
      ? (...told: unknown[]) => {
          // Such as a part of an image, or a widest width.
          if (told.length > Math.max(words.length, 1))
            unknown(`${name} mit ${told.length} Angaben`)();
          const item: Item = { op: name, layer };
          words.forEach((word, i) => (item[word] = told[i]));
          if (name === "drawImage") item.image = named(told[0]);
          if (!words.length) {
            const { ops, at } = pathOf((told[0] as object) ?? ctx);
            item.path = { ops, at: [...at] };
          }
          report(Object.assign(item, state(ctx, name)));
        }
      : builder(name);
  }
  Object.assign(ctx, own);
}
