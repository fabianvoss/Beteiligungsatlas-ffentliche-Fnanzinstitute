import { ArrowLeft, ArrowRight, UserRound } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
  type RefObject,
} from "react";
import { percent } from "./share-figure.ts";
import { ownerRing, type RingOwner } from "./owner-ring.ts";
import type { SheetEntry } from "./sheet.ts";

const palette = [
  "#6bc7e8",
  "#f7ab68",
  "#d0a6ff",
  "#83d78e",
  "#f4d36a",
  "#f397b0",
];
const otherColor = "#8ab7f5";
const unknownColor = "#a3adba";
const maxHeight = 178;

type Piece = NonNullable<ReturnType<typeof ownerRing>>["pieces"][number];

function point(cx: number, cy: number, radius: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: cx + Math.cos(radians) * radius,
    y: cy + Math.sin(radians) * radius,
  };
}

function path(cx: number, cy: number, radius: number, piece: Piece) {
  const from = point(cx, cy, radius, piece.start);
  const end = point(cx, cy, radius, piece.start + piece.sweep);
  return `M${from.x},${from.y} A${radius},${radius} 0 ${Number(piece.sweep > 180)} 1 ${end.x},${end.y}`;
}

function format(share: number) {
  return share > 0 && share < 0.005
    ? "unter 0,01 %"
    : percent(Math.round(share * 100)).replace(",00", "");
}

function paint(piece: Piece, index: number) {
  if (piece.kind === "unknown") return unknownColor;
  if (piece.kind === "other") return otherColor;
  return palette[index % palette.length];
}

function identity(piece: Piece) {
  return piece.kind === "owner" ? String(piece.owner) : piece.kind;
}

export function OwnerChart({
  model,
  owners,
  viewport,
  expanded,
  openList,
  openRelationship,
  openProfile,
  fallback,
}: {
  model?: { rows: RingOwner[]; complete: boolean };
  owners: SheetEntry[];
  viewport: RefObject<HTMLDivElement | null>;
  expanded: boolean;
  openList: (opener: HTMLElement) => void;
  openRelationship: (entry: SheetEntry) => void;
  openProfile: (id: string) => void;
  fallback: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLButtonElement>(null);
  const label = useRef(new Map<string, HTMLButtonElement>());
  const [dimensions, resize] = useState({ width: 350, height: 154 });
  const [fit, setFit] = useState<(name: string, width: number) => boolean>(
    () => () => true,
  );
  const [selected, select] = useState<string>();
  useEffect(() => {
    const element = box.current;
    const scroll = viewport.current;
    if (!element || !scroll) return;
    let active = true;
    const context = document.createElement("canvas").getContext("2d");
    const font = getComputedStyle(element).fontFamily;
    function measure() {
      if (!element || !scroll || !element.clientWidth) return;
      const available =
        scroll.getBoundingClientRect().bottom -
        element.getBoundingClientRect().top -
        scroll.scrollTop -
        3;
      const next = {
        width: element.clientWidth,
        height: Math.max(0, Math.min(maxHeight, Math.floor(available))),
      };
      resize((prior) =>
        prior.width === next.width && prior.height === next.height
          ? prior
          : next,
      );
    }
    function measureNames() {
      if (!active || !context) return;
      context.font = "600 12px " + font;
      setFit(() => (name: string, width: number) => {
        let line = "";
        let lines = 1;
        for (const word of name.match(/[^\s-]+-?/g) ?? []) {
          const next = line
            ? line + (line.endsWith("-") ? "" : " ") + word
            : word;
          if (context.measureText(next).width <= width - 8) line = next;
          else {
            lines++;
            line = word;
            if (lines > 2 || context.measureText(word).width > width - 8)
              return false;
          }
        }
        return true;
      });
      measure();
    }
    measure();
    measureNames();
    void document.fonts.ready.then(measureNames);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(scroll);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [viewport, expanded]);
  const ring =
    model &&
    ownerRing(model.rows, { ...dimensions, fits: fit }, model.complete);
  const current = ring?.pieces.find((piece) => identity(piece) === selected);
  const entry = current?.kind === "owner" ? owners[current.owner] : undefined;
  useLayoutEffect(() => {
    if (selected) summary.current?.focus({ preventScroll: true });
  }, [selected]);
  function close() {
    select(undefined);
    if (selected)
      requestAnimationFrame(() =>
        label.current.get(selected)?.focus({ preventScroll: true }),
      );
  }
  function figure(piece: Piece) {
    if (piece.kind !== "owner") return format(piece.share);
    const row = owners[piece.owner];
    if (row.share === null) return row.figure;
    return model?.rows[piece.owner].share === piece.share
      ? row.figure.replace(",00 %", " %")
      : format(piece.share);
  }

  return (
    <div ref={box}>
      {!ring ? (
        fallback
      ) : (
        <>
          <div
            className="owner-chart"
            role="group"
            aria-label="Eigentümerring"
            onKeyDown={(event) => {
              if (event.key === "Escape" && current) {
                event.stopPropagation();
                close();
              }
            }}
            style={{ height: dimensions.height }}
          >
            <svg
              viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
              aria-hidden="true"
            >
              {ring.pieces.map((piece, index) => {
                const key = identity(piece);
                const radius = ring.radius - 10;
                const shape =
                  piece.sweep >= 359.999 ? (
                    <circle cx={ring.cx} cy={ring.cy} r={radius} />
                  ) : (
                    <path d={path(ring.cx, ring.cy, radius, piece)} />
                  );
                const anchor = point(
                  ring.cx,
                  ring.cy,
                  ring.radius,
                  piece.angle,
                );
                const edge =
                  piece.x < ring.cx ? piece.x + ring.labelWidth : piece.x;
                return (
                  <g key={key} stroke={paint(piece, index)}>
                    <g
                      className="owner-arc"
                      opacity={current && current !== piece ? 0.38 : 1}
                      onClick={() => select(key)}
                    >
                      {shape}
                    </g>
                    {ring.pieces.length > 1 && !current && (
                      <path
                        className="owner-lead"
                        d={`M${anchor.x},${anchor.y} L${edge},${piece.y + ring.labelHeight / 2}`}
                      />
                    )}
                  </g>
                );
              })}
            </svg>
            {ring.pieces.map((piece, index) => {
              const key = identity(piece);
              return (
                <button
                  key={key}
                  className={
                    ring.pieces.length === 1 && piece.kind === "owner"
                      ? "owner-center"
                      : "owner-label"
                  }
                  ref={(button) => {
                    if (button) label.current.set(key, button);
                    else label.current.delete(key);
                  }}
                  hidden={!!current}
                  style={
                    ring.pieces.length === 1 && piece.kind === "owner"
                      ? {
                          left: ring.cx,
                          top: ring.cy,
                          width: (ring.radius - 19) * 2,
                        }
                      : {
                          left: piece.x,
                          top: piece.y,
                          width: ring.labelWidth,
                          borderColor: paint(piece, index),
                        }
                  }
                  onClick={() => select(key)}
                >
                  <b>{piece.name}</b>
                  <span>{figure(piece)}</span>
                </button>
              );
            })}
            {current && (
              <>
                <button
                  ref={summary}
                  className="owner-center"
                  aria-label={`${current.name}, ${figure(current)}${entry?.amount ? ", " + entry.amount : ""}. Ringübersicht`}
                  onClick={close}
                  style={{
                    left: ring.cx,
                    top: ring.cy,
                    width: (ring.radius - 19) * 2,
                  }}
                >
                  <b>{current.name}</b>
                  <span>{figure(current)}</span>
                  {entry?.amount && <small>{entry.amount}</small>}
                  {current.kind === "other" && (
                    <small>{current.count} Eigentümer</small>
                  )}
                </button>
                <div
                  className="owner-actions"
                  style={
                    {
                      top: ring.cy,
                      "--owner-action-width": ring.labelWidth + "px",
                    } as CSSProperties
                  }
                >
                  <button
                    className="owner-action"
                    onClick={close}
                    aria-label="Ringübersicht"
                  >
                    <ArrowLeft size={16} aria-hidden="true" /> Übersicht
                  </button>
                  {entry ? (
                    <div>
                      <button
                        className="owner-action"
                        onClick={() => openRelationship(entry)}
                      >
                        <ArrowRight size={16} aria-hidden="true" /> Verbindung
                      </button>
                      <button
                        className="owner-action"
                        onClick={() => openProfile(entry.id)}
                      >
                        <UserRound size={16} aria-hidden="true" /> Profil
                      </button>
                    </div>
                  ) : current.kind === "other" ? (
                    <button
                      className="owner-action"
                      onClick={(event) => openList(event.currentTarget)}
                    >
                      Als Liste
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </div>
          <button
            className="sheet-link"
            onClick={(event) => openList(event.currentTarget)}
          >
            Alle Eigentümer als Liste
          </button>
        </>
      )}
    </div>
  );
}
