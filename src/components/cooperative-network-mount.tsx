import { useEffect } from "react";

import { getCurrentUserId } from "@/lib/current-user";

/**
 * Ponto de montagem sem UI do Browser Node: mantém o runtime único vivo em qualquer tela enquanto
 * houver sessão (o próprio runtime só opera se a pessoa tiver ativado a participação) e registra o
 * leitor de cache público entre pares no cliente de API. O módulo é carregado sob demanda para não
 * pesar na casca inicial de quem não participa.
 */
export function CooperativeNetworkMount() {
  const userId = getCurrentUserId();

  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    let runtime: { suspend: () => void } | null = null;
    let unregister: (() => void) | null = null;
    void Promise.all([
      import("@/modules/cooperative-network/runtime/cooperative-network-runtime"),
      import("@/lib/continuity-bridge"),
    ])
      .then(([runtimeModule, bridge]) => {
        if (disposed) return;
        const instance = runtimeModule.getCooperativeNetworkRuntime();
        runtime = instance;
        unregister = bridge.registerPeerCacheProvider((path) => instance.readPeerCachedBody(path));
        void instance.bootstrap(userId);
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      unregister?.();
      runtime?.suspend();
    };
  }, [userId]);

  return null;
}
