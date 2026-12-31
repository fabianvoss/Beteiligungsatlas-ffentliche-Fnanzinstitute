import { atlas } from "./model.ts";
import type { Calculated } from "./holdings.tsx";
import type { NetView, ViewStake } from "./views.ts";

export type Selection =
  | { kind: "profile"; id: string }
  | { kind: "relationship"; id: string }
  | { kind: "share"; source: string; target: string }
  | { kind: "way"; sight: Calculated; stake: ViewStake }
  | { kind: "association-context"; id: string; view: NetView; notes: string[] }
  | { kind: "help" }
  | { kind: "coverage" }
  | { kind: "historical" };
export type Select = (next: Selection) => void;
export function Name({ id, select }: { id: string; select: Select }) {
  const profile = atlas.profile(id);
  return (
    <button className="name" onClick={() => select({ kind: "profile", id })}>
      {profile.short}
    </button>
  );
}
