import type { NetObservation } from "./net-reachability.ts";
import { completeMapName } from "./selected-name.ts";
export type CloseupWitness = {
  stable: boolean;
  member?: NetObservation["members"][number];
  [key: string]: unknown;
};
/** The same institution's individually accessible name and sign may need different real pictures. */
export function closeupWitnesses(
  id: string,
  name: string,
  pictures: readonly CloseupWitness[],
) {
  if (!pictures.length || pictures.some((p) => !p.stable)) return false;
  const members = pictures.flatMap((p) =>
    p.member?.id === id && p.member.painted && p.member.hit ? [p.member] : [],
  );
  return (
    members.some((m) => m.symbol) &&
    members.some((m) => !!m.name && completeMapName(m.name, name))
  );
}
