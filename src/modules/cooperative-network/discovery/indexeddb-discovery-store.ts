import type { BrowserDiscoveryStore } from "@/types/application/cooperative-network/browser-discovery-store";
import type { DiscoveryStoreState } from "@/types/application/cooperative-network/discovery-store-state";

const DATABASE_NAME = "enois-cooperative-discovery";
const DATABASE_VERSION = 1;
const STORE_NAME = "discovery-state";

function indexedDb(): IDBFactory {
  const value = globalThis.indexedDB;
  if (!value) throw new Error("IndexedDB indisponível neste navegador.");
  return value;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDb().open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao abrir descoberta."));
    request.onblocked = () => reject(new Error("IndexedDB de descoberta bloqueado por outra aba."));
  });
}

function resultOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao ler descoberta."));
  });
}

function done(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Falha ao gravar descoberta."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Gravação abortada."));
  });
}

/**
 * Persistência do log de descoberta em banco próprio (`enois-cooperative-discovery` v1), aditivo
 * em relação ao banco do Browser Node: cada dono de sessão tem seu estado e nada é compartilhado
 * entre contas do mesmo navegador.
 */
export class IndexedDbBrowserDiscoveryStore implements BrowserDiscoveryStore {
  async load(ownerUserId: string): Promise<DiscoveryStoreState | null> {
    const db = await openDatabase();
    try {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(ownerUserId) as IDBRequest<
        DiscoveryStoreState | undefined
      >;
      const record = await resultOf(request);
      return record ?? null;
    } finally {
      db.close();
    }
  }

  async save(ownerUserId: string, state: DiscoveryStoreState): Promise<void> {
    const db = await openDatabase();
    try {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(state, ownerUserId);
      await done(transaction);
    } finally {
      db.close();
    }
  }

  async clear(ownerUserId: string): Promise<void> {
    const db = await openDatabase();
    try {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(ownerUserId);
      await done(transaction);
    } finally {
      db.close();
    }
  }
}
