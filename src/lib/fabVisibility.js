// FAB VISIBILITY (Dec 14, 2026). Screens that already ARE a focused flow can
// hide the floating + while they're on screen, wherever they were opened
// from (the shortlist board opens from the With friends tab, a notification,
// or Profile → Your sessions, so App.js can't know from its own state).
// A screen calls useHideFab(true) while mounted; FloatingActionButton reads
// useFabHidden(). A counter, so overlapping screens can't un-hide each other.
import { useEffect, useSyncExternalStore } from "react";

let hiders = 0;
const listeners = new Set();

function emit() {
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useHideFab(active = true) {
  useEffect(() => {
    if (!active) return undefined;
    hiders += 1;
    emit();
    return () => {
      hiders -= 1;
      emit();
    };
  }, [active]);
}

export function useFabHidden() {
  return useSyncExternalStore(subscribe, () => hiders > 0);
}
