import { useSyncExternalStore } from "react";

/** Briefly marks tasks that a teammate just changed, so cards can pulse. */
const flashing = new Set<string>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function flashTask(taskId: string, ms = 1800) {
  flashing.add(taskId);
  emit();
  window.setTimeout(() => {
    flashing.delete(taskId);
    emit();
  }, ms);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useIsFlashing(taskId: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => flashing.has(taskId),
    () => false,
  );
}
