import {
  Landmark,
  Building2,
  Flag,
  UsersRound,
  Building,
  ShieldCheck,
  Network,
  HandHeart,
} from "lucide-react";
import { atlas } from "./model.ts";

export const categories = {
  Bank: { label: "Bank", Icon: Landmark, color: "#9ccdff" },
  Versicherer: { label: "Versicherer", Icon: ShieldCheck, color: "#ff9dbb" },
  Land: { label: "Land", Icon: Flag, color: "#76efdc" },
  Gesellschaft: { label: "Gesellschaft", Icon: Building2, color: "#c5b2ff" },
  Kommune: { label: "Kommune", Icon: Building, color: "#a1dec2" },
  Stiftung: { label: "Stiftung", Icon: HandHeart, color: "#f2ee7e" },
  "Unselbstständige Einheit": {
    label: "Unselbstständige Einheit",
    Icon: Network,
    color: "#a9b5e3",
  },
  Verband: { label: "Verband", Icon: UsersRound, color: "#ffd5a1" },
};
export function category(id: string) {
  return categories[atlas.profile(id).kind];
}
