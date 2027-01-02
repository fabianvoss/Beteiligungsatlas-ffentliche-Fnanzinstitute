import type { Navigation } from "./navigation.ts";
import type { Hit } from "./touch.ts";

type Actions = Pick<Navigation, "focus" | "openWay"> & {
  openRelationship: (id: string) => void;
};

/** A painted hit and its keyboard equivalent perform the same action. */
export function activateMapHit(hit: Hit, actions: Actions) {
  if ("institution" in hit) actions.focus(hit.institution);
  else if (hit.line.opensWay) actions.openWay(hit.line);
  else if (hit.line.recorded) actions.openRelationship(hit.line.recorded);
}
