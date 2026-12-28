import { useSyncExternalStore } from "react";
import { phoneWidth } from "./point.ts";

/** Whether the window is at most as wide as this, in pixels. */
function upTo(width: number) {
  const query = matchMedia(`(max-width: ${width}px)`);
  const subscribe = (change: () => void) => {
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  };
  return () => useSyncExternalStore(subscribe, () => query.matches);
}

/**
 * Whether some controls stand elsewhere because the screen is as narrow as a
 * phone.
 */
export const usePhone = upTo(phoneWidth);
/** Whether some symbols stand without their text, see the styles. */
export const useNarrow = upTo(1200);
