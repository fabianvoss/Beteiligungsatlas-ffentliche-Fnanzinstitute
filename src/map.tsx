// Bausteine der Karte, aus denen das Netz und ein Weg darin bestehen.
import { relationshipKinds, type RelationshipKind } from "./atlas.ts";
import { relationshipColors } from "./symbols.ts";

const context = document.createElement("canvas").getContext("2d")!;
export function textWidth(text: string, font: string) {
  context.font = font;
  return context.measureText(text).width;
}

/** The color a recorded relationship is drawn in: capital before all else. */
export const lineKind = ({ kinds }: { kinds: RelationshipKind[] }) =>
  kinds.includes("Kapitalbeteiligung")
    ? "Kapitalbeteiligung"
    : relationshipKinds.find((kind) => kinds.includes(kind))!;

const markerId = (set: string, kind: RelationshipKind) =>
  set + "-" + relationshipKinds.indexOf(kind);

/** The arrowheads of one drawing, by its own name `set`. */
export function Markers({ set }: { set: string }) {
  return relationshipKinds.map((kind) => (
    <marker
      key={kind}
      id={markerId(set, kind)}
      markerWidth="10"
      markerHeight="10"
      markerUnits="userSpaceOnUse"
      orient="auto"
      refX="8"
      refY="5"
    >
      <path
        d="M1 1 L9 5 L1 9"
        stroke={relationshipColors[kind]}
        fill="none"
        strokeWidth="1.45"
      />
    </marker>
  ));
}

/** A line with its arrowhead and a wider, unseen path to tap it. */
export function Edge({
  set,
  kind,
  path,
  title,
  open,
  className,
  opacity = 0.72,
  glint,
}: {
  set: string;
  kind: RelationshipKind;
  path: string;
  title: string;
  open: () => void;
  className: string;
  opacity?: number;
  /** How long after the others a light starts to travel along the line. */
  glint?: number;
}) {
  return (
    <g className={"edge " + className} onClick={open}>
      <title>{title}</title>
      <path d={path} fill="none" stroke="transparent" strokeWidth="24" />
      <path
        className="stroke"
        d={path}
        fill="none"
        stroke={relationshipColors[kind]}
        strokeWidth="1.1"
        opacity={opacity}
        markerEnd={`url(#${markerId(set, kind)})`}
      />
      {glint !== undefined && (
        <path
          className="glint"
          style={{ animationDelay: glint + "s" }}
          d={path}
          fill="none"
          stroke="white"
          pathLength="100"
          strokeDasharray="3 100"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}
