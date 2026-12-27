// Bausteine, aus denen ein Weg gezeichnet ist.
import { relationshipKinds, type RelationshipKind } from "./atlas.ts";
import { relationshipColors } from "./symbols.ts";

const context = document.createElement("canvas").getContext("2d")!;
export function textWidth(text: string, font: string) {
  context.font = font;
  return context.measureText(text).width;
}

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
  glint,
}: {
  set: string;
  kind: RelationshipKind;
  path: string;
  title: string;
  open: () => void;
  /** How long after the others a light starts to travel along the line. */
  glint?: number;
}) {
  return (
    <g className="edge" onClick={open}>
      <title>{title}</title>
      <path d={path} fill="none" stroke="transparent" strokeWidth="24" />
      <path
        d={path}
        fill="none"
        stroke={relationshipColors[kind]}
        strokeWidth="1.1"
        opacity="0.72"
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
