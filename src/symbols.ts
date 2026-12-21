import { Landmark, Building2, Flag, UsersRound } from "lucide-react";
import { atlas } from "./model.ts";

export const categories = {
  Bank: { label: "Bank", Icon: Landmark, color: "#9ccdff" },
  Land: { label: "Land", Icon: Flag, color: "#76efdc" },
  Gesellschaft: { label: "Gesellschaft", Icon: Building2, color: "#c5b2ff" },
  Verband: { label: "Verband", Icon: UsersRound, color: "#ffd5a1" },
};
export function category(id: string) {
  return categories[atlas.profile(id).kind];
}
