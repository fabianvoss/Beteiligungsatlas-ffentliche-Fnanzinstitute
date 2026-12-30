import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import type { Graph } from "./atlas.ts";
import { listen } from "./gestures.ts";
import type { TotalLine, TotalNet } from "./holdings.tsx";
import type { Navigation } from "./navigation.ts";
import { phoneWidth, type Point, type Rect } from "./point.ts";
import { Picture, type Drawn, type Placed, type Scene } from "./picture.ts";
import { loadSprites } from "./sprites.tsx";
import { categories } from "./symbols.ts";
import {
  calculatedLines,
  recordedLines,
  stepLines,
  touches,
  type Line,
} from "./surroundings.ts";

/** On a large monitor everything grows, not only the space between. */
const enlarge = (width: number, height: number) =>
  Math.min(2, Math.max(1, Math.min(width / 1500, height / 800)));
/** More pixels than this an iPhone does not draw. */
const pixels = 12e6;

/** What the pointer or the keyboard is on, told beside it. */
type Hint = Point & { text: string };

/** The height of the note below the net on a phone, --note in style.css. */
const note = 28;

/** So much of the map the result of a way covers, if there is one. */
const covered = (result: HTMLElement | null | undefined, map: HTMLElement) => {
  if (!result) return;
  const [above, below] = [result, map].map((el) => el.getBoundingClientRect());
  const scale = enlarge(map.clientWidth, map.clientHeight);
  return (below.bottom - above.top) / scale;
};

export function Network({
  full,
  graph,
  navigation,
  holdings,
  way,
  result,
  select,
}: {
  /** The whole net. The sky shows it, whatever a filter hides. */
  full: Graph;
  /** The same without what a filter hides. */
  graph: Graph;
  navigation: Navigation;
  /** The owners and holdings of the focused institution in the view shown, if not the direct one. */
  holdings?: TotalNet;
  /** The way that stands in it, from an owner down to what it holds. */
  way?: TotalLine;
  /** What it comes to stands on the map, which leaves it free. */
  result?: RefObject<HTMLElement | null>;
  select: (id: string) => void;
}) {
  const { view, history, standing } = navigation;
  const { focus } = view;
  const viewport = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLCanvasElement>(null);
  const above = useRef<HTMLCanvasElement>(null);
  const picture = useRef<Picture>(undefined);
  const [scale, setScale] = useState(1);
  const [scene, setScene] = useState<Scene>();
  const [hint, setHint] = useState<Hint>();
  const byId = useMemo(
    () => new Map(full.institutions.map((n) => [n.id, n])),
    [full],
  );
  const recorded = useMemo(() => recordedLines(graph), [graph]);
  const own = useMemo(
    () =>
      focus
        ? (holdings ? calculatedLines(holdings) : recorded).filter((line) =>
            touches(line, focus),
          )
        : [],
    [focus, holdings, recorded],
  );

  const steps = useMemo(() => way?.steps && stepLines(way.steps), [way]);

  /** Whoever has a line, recorded or calculated. */
  const linked = useMemo(
    () =>
      new Set(
        [...full.relationships, ...own, ...(steps ?? [])].flatMap((r) => [
          r.source,
          r.target,
        ]),
      ),
    [full, own, steps],
  );

  /** Whoever opened a way by keyboard comes back to where they were. */
  const opener = useRef<{ label: string; focus?: string }>(undefined);
  function openWay(line: { source: string; target: string }) {
    const label = document.activeElement
      ?.closest(".overlay button")
      ?.getAttribute("aria-label");
    opener.current = label ? { label, focus } : undefined;
    navigation.openWay(line);
  }
  useEffect(() => {
    // A net that is on its way again may still show what came to rest before,
    // such as the way that has just closed.
    const moving = viewport.current!.getAttribute("aria-busy") === "true";
    if (way || moving || !opener.current) return;
    const { label, focus: before } = opener.current;
    // Someone on the way was chosen, and "Zurück" still leads to it.
    if (focus !== before && history.some((stop) => stop.way)) return;
    opener.current = undefined;
    const { activeElement } = document;
    if (focus !== before || !activeElement?.matches("body, .back")) return;
    [...viewport.current!.querySelectorAll<HTMLElement>(".overlay button")]
      .find((el) => el.getAttribute("aria-label") === label)
      ?.focus({ preventScroll: true });
    // Only once the net rests, not already when the way closes.
  }, [scene]);

  const openLine = (line: Line) =>
    line.recorded ? select(line.recorded) : openWay(line);
  /**
   * A neighbor in a calculated view opens its way instead of taking the focus.
   * On a way each one takes it.
   */
  const choose = (id: string) => {
    const onward =
      !way &&
      id !== focus &&
      holdings?.lines.find(
        (l) => l.steps && (l.source === id || l.target === id),
      );
    if (onward) openWay(onward);
    else navigation.focus(id);
  };
  const act = useRef({ openLine, choose, zoomed: navigation.zoomed });
  useLayoutEffect(() => {
    act.current = { openLine, choose, zoomed: navigation.zoomed };
  });

  useLayoutEffect(() => {
    const el = viewport.current!;
    const drawn = new Picture(below.current!, above.current!, full, {
      moving() {
        el.setAttribute("aria-busy", "true");
        setHint(undefined);
      },
      rest(scene) {
        el.setAttribute("aria-busy", "false");
        standing.current = { place: drawn.place(), away: scene.away };
        setScene(scene);
      },
      focused: (id) => act.current.zoomed(id),
    });
    picture.current = drawn;
    loadSprites().then((sprites) => drawn.dress(sprites));
    let scale = 1;
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = el;
      if (!width || !height) return;
      scale = enlarge(width, height);
      setScale(scale);
      const ratio = Math.min(
        2,
        devicePixelRatio,
        Math.sqrt(pixels / (width * height)),
      );
      const foot = covered(result?.current, el);
      const top = el.offsetTop / scale;
      drawn.resize(width / scale, height / scale, ratio * scale, foot, top);
    });
    observer.observe(el);
    const inside = ({ x, y }: Point) => ({ x: x / scale, y: y / scale });
    /** Beneath the result of a way nothing is tapped that one hardly sees. */
    const covers = ({ x, y }: Point) => {
      if (!result?.current) return false;
      const map = el.getBoundingClientRect();
      const box = result.current.getBoundingClientRect();
      const at = { x: x + map.x, y: y + map.y };
      return (
        at.x >= box.left &&
        at.x <= box.right &&
        at.y >= box.top &&
        at.y <= box.bottom
      );
    };
    const stop = listen(el, {
      move: (factor, from, to) => drawn.move(factor, inside(from), inside(to)),
      turn: (factor, on) => drawn.zoomBy(factor, inside(on)),
      hold: (held) => drawn.hold(held),
      press(at, target) {
        if (covers(at)) return () => {};
        const hit = drawn.hit(inside(at));
        if (hit)
          return () =>
            "line" in hit
              ? act.current.openLine(hit.line)
              : act.current.choose(hit.institution);
        const button = target.closest<HTMLElement>(".overlay button");
        return button ? () => button.click() : undefined;
      },
      hover(at) {
        const hit = at && !covers(at) && drawn.hit(inside(at));
        el.style.cursor = hit ? "pointer" : "";
        setHint(
          !hit
            ? undefined
            : "line" in hit
              ? { ...inside(at), text: hit.line.name }
              : drawn.hint(hit.institution),
        );
      },
    });
    return () => {
      stop();
      observer.disconnect();
      drawn.destroy();
      standing.current = { place: drawn.place(), away: drawn.away };
    };
  }, [full]);

  const known = useRef<Navigation["view"]>(undefined);
  useLayoutEffect(() => {
    const aim =
      known.current === view
        ? "here"
        : // Back from another view, the map stands as it was left.
          (!known.current && standing.current?.place) || view.aim;
    known.current = view;
    picture.current!.show(
      {
        recorded,
        focus,
        own,
        calculated: !!holdings,
        // Its mark would be mistaken for a share in the calculated views.
        previous: holdings ? undefined : history.at(-1)?.focus,
        foot:
          holdings && matchMedia(`(max-width: ${phoneWidth}px)`).matches
            ? note
            : 0,
        way: steps && {
          lines: steps,
          destination:
            way &&
            (way.source === focus
              ? way.target
              : way.target === focus
                ? way.source
                : undefined),
          foot: covered(result?.current, viewport.current!) ?? 0,
        },
      },
      aim,
    );
  }, [view, recorded, own, history, holdings, steps]);
  useEffect(
    () => () => {
      known.current = undefined;
    },
    [full],
  );

  const style = (box: Rect) => ({
    left: box.left,
    top: box.top,
    width: box.right - box.left,
    height: box.bottom - box.top,
  });
  const { institutions = [], lines = [] } = scene ?? {};
  const glints = scene?.focus
    ? lines
        .filter(({ line, own }) => own && line.style === "recorded")
        // Every moving light costs power.
        .slice(0, 40)
    : [];
  const size = {
    transform: scale === 1 ? undefined : `scale(${scale})`,
    width: 100 / scale + "%",
    height: 100 / scale + "%",
  };
  /* A button on each symbol and figure. On a way, its own come first. */
  const planet = ({ id, x, y, size, symbol, pale, name }: Placed) => (
    <button
      key={id}
      // The two others only tell the tests what is drawn.
      className={"planet" + (symbol ? "" : " point") + (pale ? " fade" : "")}
      style={{ left: x, top: y, width: size, height: size }}
      aria-label={
        byId.get(id)!.short +
        (linked.has(id) ? "" : ", noch ohne erfasste Beziehungen")
      }
      aria-pressed={id === scene!.focus}
      onClick={() => choose(id)}
      onFocus={() => setHint(picture.current!.hint(id))}
      onBlur={() => setHint(undefined)}
    >
      {name && (
        <span
          style={{
            ...style(name),
            left: name.left - x + size / 2,
            top: name.top - y + size / 2,
            textAlign: name.align,
          }}
        >
          {name.lines.join("\n")}
        </span>
      )}
    </button>
  );
  const quote = ({ line, box, figure, own, marker }: Drawn) => (
    <button
      key={line.id}
      className={
        "quote" + (figure ? "" : " unlabeled") + (own ? "" : " beyond")
      }
      style={style(box)}
      aria-label={line.name}
      onClick={() => openLine(line)}
      onFocus={() =>
        setHint({
          x: (box.left + box.right) / 2,
          y: box.top,
          text: line.name,
        })
      }
      onBlur={() => setHint(undefined)}
    >
      {figure &&
        (marker ??
          [line.before, line.value, line.after].filter(Boolean).join(" "))}
    </button>
  );
  return (
    <>
      <div
        className="viewport"
        role="region"
        aria-label="Beteiligungsnetz"
        aria-busy="true"
        ref={viewport}
      >
        <canvas ref={below} aria-hidden="true" />
        <div className="overlay" style={size}>
          {glints.map((drawn, i) => (
            <Glint key={drawn.line.id} {...drawn} delay={-i * 1.37} />
          ))}
        </div>
        <canvas ref={above} aria-hidden="true" />
        <div className="overlay" style={size}>
          {way
            ? [
                ...institutions.filter((n) => !n.pale).map(planet),
                ...lines.filter((l) => l.own).map(quote),
                ...institutions.filter((n) => n.pale).map(planet),
                ...lines.filter((l) => !l.own).map(quote),
              ]
            : [...institutions.map(planet), ...lines.map(quote)]}
          {hint && (
            <Tooltip {...hint} viewport={viewport.current!} scale={scale} />
          )}
        </div>
        {scene?.unnamed && (
          <p
            className="dense-hint"
            style={way && { bottom: scene.foot * scale }}
          >
            {way
              ? "Vergrößern zeigt alle Namen und Anteile."
              : "Vergrößern zeigt mehr Namen, das Profil alle Verbindungen."}
          </p>
        )}
      </div>
      <div className="legend">
        {Object.entries(categories)
          .filter(([kind]) => full.institutions.some((n) => n.kind === kind))
          .map(([, c]) => (
            <span key={c.label}>
              <i style={{ background: c.color }} />
              {c.label}
            </span>
          ))}
        {holdings && !way && (
          <span>
            <i className="dashes solid" />
            Durchgezogen: unmittelbar
          </span>
        )}
        {holdings && !way && (
          <span>
            <i className="dashes" />
            Gestrichelt: ganz oder teilweise mittelbar
          </span>
        )}
        {!way && own.some((line) => line.style === "unproven") && (
          <span>
            <i className="dashes dots" />
            Gepunktet: nicht belegt
          </span>
        )}
      </div>
      <div className={"zoom glass" + (!focus && scene?.away ? " moved" : "")}>
        <button
          aria-label="Verkleinern"
          title="Verkleinern"
          onClick={() => picture.current!.zoomBy(0.8)}
        >
          <Minus size={17} />
        </button>
        <button
          aria-label="Vergrößern"
          title="Vergrößern"
          onClick={() => picture.current!.zoomBy(1.25)}
        >
          <Plus size={17} />
        </button>
        <button
          aria-label="Gesamtansicht"
          title="Gesamtansicht"
          onClick={navigation.reset}
        >
          <Maximize size={16} />
        </button>
      </div>
    </>
  );
}

/** A light that travels along a line of the selection. */
function Glint({ from, to, delay }: Drawn & { delay: number }) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return (
    <i
      className="glint"
      style={
        {
          "--line": `translate(${from.x}px,${from.y}px) rotate(${angle}rad)`,
          "--length": length - 24 + "px",
          transformOrigin: "0 0",
          animationDelay: delay + "s",
        } as CSSProperties
      }
    />
  );
}

/** Beside what it tells about, but never past the edge. */
function Tooltip({
  x,
  y,
  text,
  viewport,
  scale,
}: Hint & { viewport: HTMLElement; scale: number }) {
  const width = viewport.clientWidth / scale;
  const margin = Math.min(width / 2, 128);
  const below = y < 65;
  return (
    <span
      className="map-tooltip"
      aria-hidden="true"
      data-below={below}
      style={{
        left: Math.min(width - margin, Math.max(margin, x)),
        top: y,
        transform: `translate(-50%, ${below ? "20px" : "calc(-100% - 20px)"})`,
      }}
    >
      {text}
    </span>
  );
}
