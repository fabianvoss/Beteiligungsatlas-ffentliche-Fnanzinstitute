import type { Band } from "./owner-partition.ts";

/** A Verband may be both a terminal remainder and an intermediate holder. */
type Association = {
  holders: readonly string[];
  residual: Band | null;
  /** Class-related remainders can only be measured on each individual path. */
  retain?: boolean;
};

/** Only finds endpoints, not their shares. The existing path solver still calculates every path. */
export function associationOwners(
  id: string,
  above: (id: string) => readonly string[],
  ordinaryEnd: (id: string) => boolean,
  association: (id: string) => Association | undefined,
) {
  const last = new Set<string>();
  const hard = new Set<string>();
  const residual = new Map<string, Band>();
  const walked = new Set([id]);
  for (const at of walked) {
    const group = association(at);
    for (const holder of group?.holders ?? above(at)) {
      // The selected institution is never its own owner. The path solver accounts for a return.
      if (holder === id) continue;
      const next = association(holder);
      if (next) {
        if (next.residual || next.retain) last.add(holder);
        if (next.residual) residual.set(holder, next.residual);
        if (next.holders.length) walked.add(holder);
        else hard.add(holder);
      } else if (ordinaryEnd(holder)) {
        hard.add(holder);
        last.add(holder);
      } else walked.add(holder);
    }
  }
  walked.delete(id);
  return {
    last,
    hard,
    residual,
    between: new Set([...walked].filter((at) => !last.has(at))),
    ownResidual: association(id)?.residual,
  };
}
