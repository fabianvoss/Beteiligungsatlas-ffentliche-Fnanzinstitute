import { useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { relationshipKinds, type Graph } from "./atlas.ts";

export function useRelationshipFilters(fullGraph: Graph) {
  const [hiddenKinds, setHiddenKinds] = useState<string[]>([]);
  const availableKinds = useMemo(
    () =>
      relationshipKinds.filter((kind) =>
        fullGraph.relationships.some((edge) => edge.kinds.includes(kind)),
      ),
    [fullGraph],
  );
  const graph = useMemo(
    () => ({
      ...fullGraph,
      relationships: fullGraph.relationships.flatMap((edge) => {
        const kinds = edge.kinds.filter((kind) => !hiddenKinds.includes(kind));
        return kinds.length
          ? [
              {
                ...edge,
                kinds,
                kind: kinds.join(" und "),
                bp: kinds.includes("Kapitalbeteiligung") ? edge.bp : null,
                associationBp: kinds.includes("Mitgliedschaft")
                  ? edge.associationBp
                  : null,
              },
            ]
          : [];
      }),
    }),
    [fullGraph, hiddenKinds],
  );
  return { graph, availableKinds, hiddenKinds, setHiddenKinds };
}
export function RelationshipFilters({
  filters,
}: {
  filters: ReturnType<typeof useRelationshipFilters>;
}) {
  const { availableKinds, hiddenKinds, setHiddenKinds } = filters;
  if (availableKinds.length <= 1) return null;
  return (
    <details className="relationship-filters">
      {/* The name, where the button shows nothing but the sign. */}
      <summary
        title="Beziehungen filtern"
        aria-label={
          "Beziehungen filtern" +
          (hiddenKinds.length
            ? `, ${availableKinds.length - hiddenKinds.length} von ${availableKinds.length} Arten`
            : "")
        }
      >
        <SlidersHorizontal size={18} />
        <span className="on-wide">Filter</span>
        {hiddenKinds.length > 0 && (
          <span className="count">
            {availableKinds.length - hiddenKinds.length}/{availableKinds.length}
          </span>
        )}
      </summary>
      <div role="group" aria-label="Beziehungsarten">
        {availableKinds.map((kind) => (
          <label key={kind}>
            <input
              type="checkbox"
              checked={!hiddenKinds.includes(kind)}
              onChange={(e) =>
                setHiddenKinds((previous) =>
                  e.target.checked
                    ? previous.filter((item) => item !== kind)
                    : [...previous, kind],
                )
              }
            />
            {kind}
          </label>
        ))}
      </div>
    </details>
  );
}
