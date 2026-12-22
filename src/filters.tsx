import { useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { Graph, Relationship } from "./atlas.ts";

const filterKinds = [
  "Trägerschaft",
  "Kapitalbeteiligung",
  "Mitgliedschaft",
  "Zentralbankfunktion",
  "Organisatorische Zuordnung",
  "Treuhand",
  "Komplementärstellung",
] as const;

function includesKind(edge: Relationship, kind: string) {
  return (
    edge.kind === kind ||
    (edge.kind === "Trägerschaft und Kapitalbeteiligung" &&
      (kind === "Trägerschaft" || kind === "Kapitalbeteiligung"))
  );
}

export function useRelationshipFilters(fullGraph: Graph) {
  const [hiddenKinds, setHiddenKinds] = useState<string[]>([]);
  const availableKinds = useMemo(
    () =>
      filterKinds.filter((kind) =>
        fullGraph.relationships.some((edge) => includesKind(edge, kind)),
      ),
    [fullGraph],
  );
  const graph = useMemo(
    () => ({
      ...fullGraph,
      relationships: fullGraph.relationships.filter((edge) =>
        filterKinds.some(
          (kind) => !hiddenKinds.includes(kind) && includesKind(edge, kind),
        ),
      ),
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
      <summary>
        <SlidersHorizontal size={16} /> Beziehungen filtern
        {hiddenKinds.length > 0 &&
          ` · ${availableKinds.length - hiddenKinds.length}/${availableKinds.length}`}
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
