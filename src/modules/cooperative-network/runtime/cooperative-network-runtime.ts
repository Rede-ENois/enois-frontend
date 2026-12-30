import { registerPeerCacheProvider } from "@/lib/continuity-bridge";

import { HttpBrowserNodeApi } from "../api/http-browser-node-api";
import { IndexedDbBrowserExecutionStore } from "../execution/indexeddb-execution-store";
import { IndexedDbBrowserIdentityStore } from "../identity/indexeddb-identity-store";
import { IndexedDbBrowserSecurityStore } from "../security/indexeddb-security-store";
import { BrowserNodeRuntime } from "./browser-node-runtime";

let singleton: BrowserNodeRuntime | null = null;

/**
 * Runtime único da aba para a participação cooperativa. A UI só monta e desmonta a tela; o
 * ciclo de vida (opt-in persistido, heartbeat enquanto visível, renovação e revogação) mora no
 * runtime.
 */
export function getCooperativeNetworkRuntime(): BrowserNodeRuntime {
  if (!singleton) {
    const runtime = new BrowserNodeRuntime({
      api: new HttpBrowserNodeApi(),
      store: new IndexedDbBrowserIdentityStore(),
      executionStore: new IndexedDbBrowserExecutionStore(),
      securityStore: new IndexedDbBrowserSecurityStore(),
      autoConnectPeers: true,
      autoConnectIntervalMs: 30_000,
      autoConnectLimit: 3,
    });
    singleton = runtime;
    registerPeerCacheProvider((path) => runtime.readPeerCachedBody(path));
  }
  return singleton;
}
