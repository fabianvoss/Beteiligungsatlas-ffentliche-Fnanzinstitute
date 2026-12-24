import { useEffect, type RefObject } from "react";

/** Reports a press anywhere outside the element, before it does anything there. */
export function useOutsidePress(
  ref: RefObject<HTMLElement | null>,
  report: () => void,
) {
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) report();
    }
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, []);
}
