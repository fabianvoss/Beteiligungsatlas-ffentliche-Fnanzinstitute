import { atlas } from "./model.ts";
import { netOf } from "./net-of.ts";

/** The comparison adapter for the two views of the focused institution. */
export function sightNets(id: string) {
  const influence = netOf(atlas, id, "influence");
  if (!influence.calculated) return;
  const assets = netOf(atlas, id, "assets");
  return {
    influence: {
      net: influence.calculated,
      notes: influence.notes,
      context: influence.context,
    },
    assets: {
      net: assets.calculated!,
      notes: assets.notes,
      context: assets.context,
    },
  };
}

/** What the current figures mean, with a way to the separate reported quotas. */
export function SightNotes({
  id,
  notes,
  context,
}: {
  id: string;
  notes: string[];
  context?: () => void;
}) {
  return (
    <div className="holdings">
      <p id={id}>
        {context ? (
          <button className="association-context" onClick={context}>
            Besondere Quoten
          </button>
        ) : (
          notes.map((note) => <span key={note}>{note} </span>)
        )}
      </p>
    </div>
  );
}
