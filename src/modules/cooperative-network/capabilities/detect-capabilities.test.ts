import { afterEach, describe, expect, it, vi } from "vitest";

import { detectCapabilities, supportsBrowserIdentity } from "./detect-capabilities";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("detecção de capabilities do navegador", () => {
  it("detecta WebCrypto/WebAssembly em ambiente Node sem window", () => {
    const capabilities = detectCapabilities();

    expect(capabilities.webCrypto).toBe(true);
    expect(capabilities.indexedDb).toBe(false);
    expect(capabilities.opfs).toBe(false);
    expect(capabilities.webRtc).toBe(false);
    expect(capabilities.webWorker).toBe(false);
    expect(capabilities.wasm).toBe(true);
  });

  it("exige WebCrypto e IndexedDB juntos para a identidade da Etapa B", () => {
    expect(supportsBrowserIdentity(detectCapabilities())).toBe(false);
    expect(
      supportsBrowserIdentity({
        webCrypto: true,
        indexedDb: true,
        opfs: false,
        webRtc: false,
        webWorker: false,
        wasm: false,
      }),
    ).toBe(true);
    expect(
      supportsBrowserIdentity({
        webCrypto: false,
        indexedDb: true,
        opfs: true,
        webRtc: true,
        webWorker: true,
        wasm: true,
      }),
    ).toBe(false);
  });

  it("declara OPFS, WebRTC e Worker quando existem no ambiente", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("indexedDB", {});
    class FakeWorker {}
    class FakeRtc {
      createDataChannel() {}
      close() {}
    }
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("RTCPeerConnection", FakeRtc);
    vi.stubGlobal("navigator", {
      storage: { getDirectory: () => Promise.resolve({}) },
    });

    const capabilities = detectCapabilities();

    expect(capabilities.indexedDb).toBe(true);
    expect(capabilities.opfs).toBe(true);
    expect(capabilities.webRtc).toBe(true);
    expect(capabilities.webWorker).toBe(true);
    expect(capabilities.webCrypto).toBe(true);
  });
});
