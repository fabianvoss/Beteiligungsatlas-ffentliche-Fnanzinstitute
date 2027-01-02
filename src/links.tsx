import { atlas } from "./model.ts";
import type { Evidence } from "./atlas.ts";
import type { ConnectionSelection, SourceGroup } from "./connection.ts";
import type { NetView } from "./views.ts";

export type Selection =
  | { kind: "profile"; id: string }
  | (ConnectionSelection & { expanded?: true })
  | { kind: "connection-sources"; groups: SourceGroup[] }
  | { kind: "evidence"; label: string; referral: Evidence[number] }
  | { kind: "association-context"; id: string; view: NetView; notes: string[] }
  | { kind: "help" }
  | { kind: "coverage" }
  | { kind: "historical" };
export type Select = (next: Selection, opener?: HTMLElement) => void;
export function Name({ id, select }: { id: string; select: Select }) {
  const profile = atlas.profile(id);
  return (
    <button className="name" onClick={() => select({ kind: "profile", id })}>
      {profile.short}
    </button>
  );
}
