import type { BrowserStoredFragment } from "@/types/application/cooperative-network/browser-stored-fragment";
import { afterEach, describe, expect, it, vi } from "vitest";

import { encryptFragment, generateFragmentId, generateStorageKey } from "./fragment-crypto";
import { OpfsBrowserFragmentStore } from "./opfs-fragment-store";

const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const OWNER_A = "nb_opfs_owner_a";
const OWNER_B = "nb_opfs_owner_b";

afterEach(() => {
  vi.unstubAllGlobals();
});

function notFoundError(): Error {
  const error = new Error("not found");
  error.name = "NotFoundError";
  return error;
}

class MockWritable {
  private content = "";

  constructor(private readonly commit: (content: string) => void) {}

  async write(data: string): Promise<void> {
    this.content += data;
  }

  async close(): Promise<void> {
    this.commit(this.content);
  }
}

class MockFileHandle {
  readonly kind = "file";

  constructor(
    private readonly readContent: () => string | undefined,
    private readonly commit: (content: string) => void,
  ) {}

  async createWritable(): Promise<MockWritable> {
    return new MockWritable(this.commit);
  }

  async getFile(): Promise<{ text: () => Promise<string> }> {
    const content = this.readContent();
    if (content === undefined) throw notFoundError();
    return { text: async () => content };
  }
}

class MockDirectory {
  readonly kind = "directory";
  readonly files = new Map<string, string>();
  readonly dirs = new Map<string, MockDirectory>();

  async getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FileSystemDirectoryHandle> {
    const existing = this.dirs.get(name);
    if (existing) return existing as unknown as FileSystemDirectoryHandle;
    if (!options?.create) throw notFoundError();
    const created = new MockDirectory();
    this.dirs.set(name, created);
    return created as unknown as FileSystemDirectoryHandle;
  }

  async getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle> {
    if (!this.files.has(name)) {
      if (!options?.create) throw notFoundError();
      this.files.set(name, "");
    }
    const handle = new MockFileHandle(
      () => this.files.get(name),
      (content) => {
        this.files.set(name, content);
      },
    );
    return handle as unknown as FileSystemFileHandle;
  }

  async removeEntry(name: string, options?: { recursive?: boolean }): Promise<void> {
    if (this.files.delete(name)) return;
    const dir = this.dirs.get(name);
    if (!dir) throw notFoundError();
    if (!options?.recursive && (dir.files.size > 0 || dir.dirs.size > 0)) {
      const error = new Error("directory not empty");
      error.name = "InvalidModificationError";
      throw error;
    }
    this.dirs.delete(name);
  }

  async *entries(): AsyncGenerator<[string, FileSystemHandle]> {
    for (const name of [...this.files.keys()]) {
      yield [name, await this.getFileHandle(name)];
    }
    for (const [name, dir] of [...this.dirs.entries()]) {
      yield [name, dir as unknown as FileSystemDirectoryHandle];
    }
  }
}

async function makeFragment(
  ownerNodeId: string,
  createdAt = NOW,
  ttlMs = 60_000,
): Promise<BrowserStoredFragment> {
  const key = await generateStorageKey();
  return encryptFragment({
    key,
    ownerNodeId,
    fragmentId: generateFragmentId(),
    createdAt,
    expiresAt: createdAt + ttlMs,
    plaintext: new TextEncoder().encode("dados opfs"),
  });
}

function createStore(root: MockDirectory) {
  return new OpfsBrowserFragmentStore({
    root: async () => root as unknown as FileSystemDirectoryHandle,
  });
}

describe("OpfsBrowserFragmentStore", () => {
  it("grava, lê, lista, soma bytes, remove por dono e limpa tudo", async () => {
    const root = new MockDirectory();
    const store = createStore(root);
    const fragmentA = await makeFragment(OWNER_A);
    const fragmentB = await makeFragment(OWNER_B);

    await store.put(OWNER_A, fragmentA);
    expect(await store.get(OWNER_A, fragmentA.manifest.fragmentId)).toEqual(fragmentA);
    expect(await store.get(OWNER_B, fragmentA.manifest.fragmentId)).toBeNull();
    expect(await store.list(OWNER_A)).toEqual([fragmentA.manifest]);
    expect(await store.list(OWNER_B)).toEqual([]);
    expect(await store.count()).toBe(1);
    expect(await store.totalBytes()).toBe(fragmentA.manifest.byteLength);

    await store.put(OWNER_B, fragmentB);
    expect(await store.count()).toBe(2);
    expect(await store.totalBytes()).toBe(
      fragmentA.manifest.byteLength + fragmentB.manifest.byteLength,
    );

    expect(await store.delete(OWNER_A, fragmentA.manifest.fragmentId)).toBe(true);
    expect(await store.delete(OWNER_A, fragmentA.manifest.fragmentId)).toBe(false);
    expect(await store.get(OWNER_A, fragmentA.manifest.fragmentId)).toBeNull();

    await store.put(OWNER_A, fragmentA);
    await store.clearOwner(OWNER_A);
    expect(await store.list(OWNER_A)).toEqual([]);
    expect(await store.count()).toBe(1);
    expect(await store.get(OWNER_B, fragmentB.manifest.fragmentId)).toEqual(fragmentB);

    await store.clearAll();
    expect(await store.count()).toBe(0);
    expect(await store.list(OWNER_B)).toEqual([]);
    await store.clearOwner("nb_dono_inexistente");
    await store.clearAll();
  });

  it("varre fragmentos expirados e mantém os vivos", async () => {
    const root = new MockDirectory();
    const store = createStore(root);
    const expired = await makeFragment(OWNER_A, NOW, 1_000);
    const live = await makeFragment(OWNER_A, NOW, 60_000);
    await store.put(OWNER_A, expired);
    await store.put(OWNER_A, live);

    expect(await store.sweepExpired(NOW + 2_000)).toBe(1);
    expect(await store.get(OWNER_A, expired.manifest.fragmentId)).toBeNull();
    expect(await store.get(OWNER_A, live.manifest.fragmentId)).toEqual(live);
    expect(await store.sweepExpired(NOW + 2_000)).toBe(0);
  });

  it("detecta arquivo corrompido no OPFS e recusa identificadores fora do contrato", async () => {
    const root = new MockDirectory();
    const store = createStore(root);
    const fragment = await makeFragment(OWNER_A);
    await store.put(OWNER_A, fragment);

    const ownerDirectory = root.dirs.get("enois-fragments")!.dirs.get(OWNER_A)!;
    ownerDirectory.files.set(`${fragment.manifest.fragmentId}.json`, "{não é json");
    await expect(store.get(OWNER_A, fragment.manifest.fragmentId)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });
    expect(await store.list(OWNER_A)).toEqual([]);
    expect(await store.count()).toBe(0);
    expect(await store.sweepExpired(NOW)).toBe(0);
    expect(await store.get(OWNER_A, fragment.manifest.fragmentId)).toBeNull();

    await expect(store.put("../fora", await makeFragment(OWNER_B))).rejects.toMatchObject({
      code: "STORAGE_FRAGMENT_INVALID",
    });
    await expect(store.get(OWNER_B, "../fora")).rejects.toMatchObject({
      code: "STORAGE_FRAGMENT_INVALID",
    });
    expect(await store.get(OWNER_B, "frag_AAAAAAAAAAAAAAAA")).toBeNull();
    expect(await store.delete(OWNER_B, "frag_AAAAAAAAAAAAAAAA")).toBe(false);
    expect(await store.list(OWNER_B)).toEqual([]);
    expect(await store.sweepExpired(NOW)).toBeGreaterThanOrEqual(0);
  });

  it("sem navigator.storage.getDirectory declara indisponível e falha explícito", async () => {
    vi.stubGlobal("navigator", {});
    expect(OpfsBrowserFragmentStore.isAvailable()).toBe(false);
    const store = new OpfsBrowserFragmentStore();
    const fragment = await makeFragment(OWNER_A);
    await expect(store.put(OWNER_A, fragment)).rejects.toMatchObject({
      code: "STORAGE_UNAVAILABLE",
    });
    await expect(store.get(OWNER_A, fragment.manifest.fragmentId)).rejects.toMatchObject({
      code: "STORAGE_UNAVAILABLE",
    });
  });

  it("trata diretório base ausente como vazio antes do primeiro put", async () => {
    const root = new MockDirectory();
    const store = createStore(root);
    expect(await store.list(OWNER_A)).toEqual([]);
    expect(await store.get(OWNER_A, "frag_AAAAAAAAAAAAAAAA")).toBeNull();
    expect(await store.count()).toBe(0);
    expect(await store.totalBytes()).toBe(0);
    expect(await store.sweepExpired(NOW)).toBe(0);
    await store.clearAll();
  });
});
