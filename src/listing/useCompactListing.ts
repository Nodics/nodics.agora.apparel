import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

/** Track whether product results should use the compact layout. */
export function useCompactListing() {
  return useSyncExternalStore(
    subscribe,
    () => window.innerWidth <= 780,
    () => false,
  );
}
