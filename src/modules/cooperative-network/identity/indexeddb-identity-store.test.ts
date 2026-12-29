import type { BrowserDeviceIdentity } from "@/types/application/cooperative-network/browser-device-identity";
import { afterEach, describe, expect, it, vi } from "vitest";

import { generateDeviceKey } from "./device-key";
import { IndexedDbBrowserIdentityStore } from "./indexeddb-identity-store";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("IndexedDbBrowserIdentityStore", () => {
  it("falha de forma explícita quando o navegador não oferece IndexedDB", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const store = new IndexedDbBrowserIdentityStore();
    const key = await generateDeviceKey();
    const identity: BrowserDeviceIdentity = {
      version: 1,
      ownerUserId: "owner-1",
      privateKey: key.privateKey,
      publicKey: key.publicKey,
      publicJwk: key.publicJwk,
      thumbprint: key.thumbprint,
      nodeId: null,
      displayName: null,
      credential: null,
      limits: {
        storageMb: 0,
        bandwidthMbps: 0,
        processingEnabled: false,
        storageEnabled: false,
      },
      capabilities: {
        webCrypto: true,
        indexedDb: false,
        opfs: false,
        webRtc: false,
        webWorker: false,
        wasm: false,
      },
      runtimeVersion: "0.1.0",
      optedIn: false,
      serverStatus: null,
      registeredAt: null,
      lastHeartbeatAt: null,
    };

    await expect(store.load("owner-1")).rejects.toThrow(/IndexedDB indisponível/);
    await expect(store.save(identity)).rejects.toThrow(/IndexedDB indisponível/);
    await expect(store.clear("owner-1")).rejects.toThrow(/IndexedDB indisponível/);
  });
});
