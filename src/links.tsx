import { atlas } from "./model.ts";

export type Selection =
  | { kind: "profile"; id: string }
  | { kind: "relationship"; id: string }
  | { kind: "share"; source?: string; target?: string }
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
