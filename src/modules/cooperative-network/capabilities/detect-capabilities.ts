import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";

/**
 * Declara o que este navegador suporta. É só declaração — o backend guarda o mapa e nenhuma
 * capability vira permissão por si. A checagem é defensiva porque o módulo também é importado em
 * SSR/testes sem DOM.
 */
export function detectCapabilities(): BrowserCapabilities {
  const hasWindow = typeof window !== "undefined";
  const cryptoObject = globalThis.crypto as Crypto | undefined;
  const navigatorObject = typeof navigator !== "undefined" ? navigator : undefined;
  const storage = navigatorObject?.storage as
    (StorageManager & { getDirectory?: () => Promise<unknown> }) | undefined;
  const rtc = (globalThis as { RTCPeerConnection?: unknown }).RTCPeerConnection;
  const worker = (globalThis as { Worker?: unknown }).Worker;
  const webAssembly = (globalThis as { WebAssembly?: { instantiate?: unknown } }).WebAssembly;

  return {
    webCrypto: typeof cryptoObject?.subtle?.generateKey === "function",
    indexedDb: hasWindow && typeof globalThis.indexedDB !== "undefined",
    opfs: typeof storage?.getDirectory === "function",
    webRtc: typeof rtc === "function",
    webWorker: typeof worker === "function",
    wasm: typeof webAssembly?.instantiate === "function",
  };
}

/** Requisitos mínimos para a identidade da Etapa B (chave não exportável + guarda local). */
export function supportsBrowserIdentity(capabilities: BrowserCapabilities): boolean {
  return capabilities.webCrypto && capabilities.indexedDb;
}
