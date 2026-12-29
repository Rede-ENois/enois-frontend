/**
 * Capacidades declaradas pelo navegador ao se registrar como nó BROWSER.
 *
 * <p>É declaração de suporte, nunca permissão: o backend guarda o mapa e a política de cada
 * etapa decide o que usar. As chaves são a allowlist fechada do contrato (`BrowserNodeService`).</p>
 */
export type BrowserCapabilities = {
  webCrypto: boolean;
  indexedDb: boolean;
  opfs: boolean;
  webRtc: boolean;
  webWorker: boolean;
  wasm: boolean;
};
