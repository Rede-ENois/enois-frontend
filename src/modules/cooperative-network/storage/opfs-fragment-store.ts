import type { BrowserFragmentStore } from "@/types/application/cooperative-network/browser-fragment-store";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStoredFragment } from "@/types/application/cooperative-network/browser-stored-fragment";

import { CooperativeNetworkError } from "../runtime/cooperative-error";

const BASE_DIRECTORY = "enois-fragments";
const SAFE_NAME = /^[A-Za-z0-9_-]{1,80}$/;

function entriesOf(
  directory: FileSystemDirectoryHandle,
): AsyncIterable<[string, FileSystemHandle]> {
  return (
    directory as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }
  ).entries();
}

function isNotFound(error: unknown): boolean {
  return Boolean(
    error && typeof error === "object" && (error as { name?: unknown }).name === "NotFoundError",
  );
}

function isCorrupted(error: unknown): boolean {
  return error instanceof CooperativeNetworkError && error.code === "STORAGE_CORRUPTED";
}

function parseStored(text: string): BrowserStoredFragment {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new CooperativeNetworkError("STORAGE_CORRUPTED", "Fragmento OPFS não é JSON válido.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new CooperativeNetworkError("STORAGE_CORRUPTED", "Fragmento OPFS fora do contrato.");
  }
  const record = parsed as { manifest?: unknown; ciphertextBase64Url?: unknown };
  if (
    !record.manifest ||
    typeof record.manifest !== "object" ||
    typeof record.ciphertextBase64Url !== "string"
  ) {
    throw new CooperativeNetworkError("STORAGE_CORRUPTED", "Fragmento OPFS incompleto.");
  }
  const manifest = record.manifest as Partial<BrowserStorageManifest>;
  if (
    typeof manifest.fragmentId !== "string" ||
    typeof manifest.ownerNodeId !== "string" ||
    typeof manifest.digestBase64Url !== "string" ||
    typeof manifest.byteLength !== "number" ||
    typeof manifest.ivBase64Url !== "string" ||
    manifest.cipher !== "AES-GCM" ||
    typeof manifest.createdAt !== "number" ||
    typeof manifest.expiresAt !== "number"
  ) {
    throw new CooperativeNetworkError("STORAGE_CORRUPTED", "Manifesto OPFS fora do contrato.");
  }
  return {
    manifest: {
      fragmentId: manifest.fragmentId,
      ownerNodeId: manifest.ownerNodeId,
      digestBase64Url: manifest.digestBase64Url,
      byteLength: manifest.byteLength,
      ivBase64Url: manifest.ivBase64Url,
      cipher: manifest.cipher,
      createdAt: manifest.createdAt,
      expiresAt: manifest.expiresAt,
    },
    ciphertextBase64Url: record.ciphertextBase64Url,
  };
}

/**
 * Backend OPFS (Origin Private File System) dos fragmentos cooperativos. Cada fragmento vira um
 * arquivo JSON `enois-fragments/<ownerNodeId>/<fragmentId>.json` com manifesto + ciphertext; só o
 * ciphertext cifrado é gravado. Usa `navigator.storage.getDirectory()` ou uma raiz injetada em teste.
 */
export class OpfsBrowserFragmentStore implements BrowserFragmentStore {
  private readonly rootProvider: (() => Promise<FileSystemDirectoryHandle>) | null;

  constructor(options?: { root?: () => Promise<FileSystemDirectoryHandle> }) {
    this.rootProvider = options?.root ?? null;
  }

  static isAvailable(): boolean {
    return (
      typeof navigator !== "undefined" && typeof navigator.storage?.getDirectory === "function"
    );
  }

  async put(ownerNodeId: string, fragment: BrowserStoredFragment): Promise<void> {
    const name = this.fileName(fragment.manifest.fragmentId);
    const owner = await this.ownerDirectory(ownerNodeId, true);
    if (!owner) {
      throw new CooperativeNetworkError("STORAGE_UNAVAILABLE", "Diretório OPFS indisponível.");
    }
    const handle = await owner.getFileHandle(name, {
      create: true,
    });
    const writable = await handle.createWritable();
    try {
      await writable.write(JSON.stringify(fragment));
    } finally {
      await writable.close();
    }
  }

  async get(ownerNodeId: string, fragmentId: string): Promise<BrowserStoredFragment | null> {
    const name = this.fileName(fragmentId);
    const owner = await this.ownerDirectory(ownerNodeId, false);
    if (!owner) return null;
    try {
      const handle = await owner.getFileHandle(name);
      const file = await handle.getFile();
      return parseStored(await file.text());
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async delete(ownerNodeId: string, fragmentId: string): Promise<boolean> {
    const name = this.fileName(fragmentId);
    const owner = await this.ownerDirectory(ownerNodeId, false);
    if (!owner) return false;
    try {
      await owner.removeEntry(name);
      return true;
    } catch (error) {
      if (isNotFound(error)) return false;
      throw error;
    }
  }

  async list(ownerNodeId: string): Promise<BrowserStorageManifest[]> {
    const owner = await this.ownerDirectory(ownerNodeId, false);
    if (!owner) return [];
    const manifests: BrowserStorageManifest[] = [];
    for await (const [name, handle] of entriesOf(owner)) {
      if (handle.kind !== "file" || !name.endsWith(".json")) continue;
      try {
        const stored = await this.readFile(handle as FileSystemFileHandle);
        manifests.push({ ...stored.manifest });
      } catch (error) {
        if (!isCorrupted(error)) throw error;
      }
    }
    return manifests;
  }

  async count(): Promise<number> {
    const records = await this.allRecords();
    return records.length;
  }

  async totalBytes(): Promise<number> {
    let total = 0;
    for (const record of await this.allRecords()) total += record.manifest.byteLength;
    return total;
  }

  async sweepExpired(nowMs: number): Promise<number> {
    const base = await this.baseDirectory(false);
    if (!base) return 0;
    let removed = 0;
    for await (const [, ownerHandle] of entriesOf(base)) {
      if (ownerHandle.kind !== "directory") continue;
      const owner = ownerHandle as FileSystemDirectoryHandle;
      for await (const [fileName, fileHandle] of entriesOf(owner)) {
        if (fileHandle.kind !== "file" || !fileName.endsWith(".json")) continue;
        let stored: BrowserStoredFragment;
        try {
          stored = await this.readFile(fileHandle as FileSystemFileHandle);
        } catch (error) {
          if (!isCorrupted(error)) throw error;
          await owner.removeEntry(fileName);
          continue;
        }
        if (stored.manifest.expiresAt <= nowMs) {
          await owner.removeEntry(fileName);
          removed += 1;
        }
      }
    }
    return removed;
  }

  async clearOwner(ownerNodeId: string): Promise<void> {
    const base = await this.baseDirectory(false);
    if (!base) return;
    try {
      await base.removeEntry(ownerNodeId, { recursive: true });
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
  }

  async clearAll(): Promise<void> {
    const base = await this.baseDirectory(false);
    if (!base) return;
    const names: string[] = [];
    for await (const [name] of entriesOf(base)) names.push(name);
    for (const name of names) {
      try {
        await base.removeEntry(name, { recursive: true });
      } catch (error) {
        if (!isNotFound(error)) throw error;
      }
    }
  }

  private fileName(fragmentId: string): string {
    if (!SAFE_NAME.test(fragmentId)) {
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_INVALID", "fragmentId inválido.");
    }
    return `${fragmentId}.json`;
  }

  private async rootDirectory(): Promise<FileSystemDirectoryHandle> {
    if (this.rootProvider) return this.rootProvider();
    const storage = typeof navigator !== "undefined" ? navigator.storage : undefined;
    if (!storage || typeof storage.getDirectory !== "function") {
      throw new CooperativeNetworkError(
        "STORAGE_UNAVAILABLE",
        "OPFS indisponível neste navegador.",
      );
    }
    return storage.getDirectory();
  }

  private async baseDirectory(create: boolean): Promise<FileSystemDirectoryHandle | null> {
    const root = await this.rootDirectory();
    try {
      return await root.getDirectoryHandle(BASE_DIRECTORY, { create });
    } catch (error) {
      if (!create && isNotFound(error)) return null;
      throw error;
    }
  }

  private async ownerDirectory(
    ownerNodeId: string,
    create: boolean,
  ): Promise<FileSystemDirectoryHandle | null> {
    if (!SAFE_NAME.test(ownerNodeId)) {
      throw new CooperativeNetworkError("STORAGE_FRAGMENT_INVALID", "ownerNodeId inválido.");
    }
    const base = await this.baseDirectory(create);
    if (!base) return null;
    try {
      return await base.getDirectoryHandle(ownerNodeId, { create });
    } catch (error) {
      if (!create && isNotFound(error)) return null;
      throw error;
    }
  }

  private async readFile(handle: FileSystemFileHandle): Promise<BrowserStoredFragment> {
    const file = await handle.getFile();
    return parseStored(await file.text());
  }

  private async allRecords(): Promise<BrowserStoredFragment[]> {
    const base = await this.baseDirectory(false);
    if (!base) return [];
    const records: BrowserStoredFragment[] = [];
    for await (const [, ownerHandle] of entriesOf(base)) {
      if (ownerHandle.kind !== "directory") continue;
      const owner = ownerHandle as FileSystemDirectoryHandle;
      for await (const [name, fileHandle] of entriesOf(owner)) {
        if (fileHandle.kind !== "file" || !name.endsWith(".json")) continue;
        try {
          records.push(await this.readFile(fileHandle as FileSystemFileHandle));
        } catch (error) {
          if (!isCorrupted(error)) throw error;
        }
      }
    }
    return records;
  }
}
