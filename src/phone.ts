import { useSyncExternalStore } from "react";

/** The same width as in the styles: up to here the controls stand as on a phone. */
const query = matchMedia("(max-width: 760px)");

function subscribe(change: () => void) {
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/** Whether some controls stand elsewhere because the screen is as narrow as a phone. */
export const usePhone = () =>
  useSyncExternalStore(subscribe, () => query.matches);
