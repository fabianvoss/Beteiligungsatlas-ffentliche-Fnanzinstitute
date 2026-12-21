import { Building2, Flag, Layers, UsersRound } from "lucide-react";
import { atlas } from "./model.ts";

export const categories = {
  Land: { label: "Land", Icon: Flag, color: "#73ded7" },
  Gesellschaft: { label: "Gesellschaft", Icon: Building2, color: "#bba2ff" },
  Verband: { label: "Verband", Icon: UsersRound, color: "#ffc793" },
};
const group = { label: "Zusammenfassung", Icon: Layers, color: "#dbbcff" };
export function category(id: string) {
  if (id === atlas.group.id) return group;
  const holder = atlas.holders.find((h) => h.id === id)!;
  return categories[holder.kind];
}
