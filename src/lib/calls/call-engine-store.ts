import { useSyncExternalStore } from "react";

import type { CallEngineState } from "@/types/application/call/call-engine-state";

import type { CallEngine } from "./call-engine";

/**
 * O motor P2P da chamada aberta nesta aba, fora do React para o provider poder criá-lo e
 * encerrá-lo em qualquer evento (inclusive `pagehide`) e o painel só observar o estado.
 */
let activeEngine: CallEngine | null = null;
let snapshot: CallEngineState | null = null;
let unsubscribeFromEngine: (() => void) | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function setActiveCallEngine(engine: CallEngine | null): void {
  if (engine === activeEngine) return;
  unsubscribeFromEngine?.();
  unsubscribeFromEngine = null;
  activeEngine = engine;
  snapshot = engine ? engine.getState() : null;
  if (engine) {
    unsubscribeFromEngine = engine.subscribe(() => {
      if (activeEngine !== engine) return;
      snapshot = engine.getState();
      notify();
    });
  }
  notify();
}

export function clearActiveCallEngine(engine: CallEngine): void {
  if (activeEngine !== engine) return;
  unsubscribeFromEngine?.();
  unsubscribeFromEngine = null;
  activeEngine = null;
  snapshot = null;
  notify();
}

export function getActiveCallEngine(): CallEngine | null {
  return activeEngine;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCallEngineState(): CallEngineState | null {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => null,
  );
}
