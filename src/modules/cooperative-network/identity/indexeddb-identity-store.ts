import type { BrowserDeviceIdentity } from "@/types/application/cooperative-network/browser-device-identity";
import type { BrowserIdentityStore } from "@/types/application/cooperative-network/browser-identity-store";

const DATABASE_NAME = "enois-cooperative-network";
const DATABASE_VERSION = 1;
const STORE_NAME = "browser-identities";

function indexedDb(): IDBFactory {
  const value = globalThis.indexedDB;
  if (!value) {
    throw new Error("IndexedDB indisponível neste navegador.");
  }
  return value;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDb().open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao abrir o IndexedDB."));
    request.onblocked = () => reject(new Error("IndexedDB bloqueado por outra aba."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Falha no IndexedDB."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Transação do IndexedDB abortada."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao ler o IndexedDB."));
  });
}

/**
 * Store padrão do runtime: IndexedDB com chave por conta dona. O `CryptoKey` não exportável é
 * clonado pelo próprio navegador dentro do registro — nunca vira JWK privado nem texto.
 */
export class IndexedDbBrowserIdentityStore implements BrowserIdentityStore {
  async load(ownerUserId: string): Promise<BrowserDeviceIdentity | null> {
    const db = await openDatabase();
    try {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(ownerUserId) as IDBRequest<
        BrowserDeviceIdentity | undefined
      >;
      const record = await requestResult(request);
      return record ?? null;
    } finally {
      db.close();
    }
  }

  async save(identity: BrowserDeviceIdentity): Promise<void> {
    const db = await openDatabase();
    try {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(identity, identity.ownerUserId);
      await transactionDone(transaction);
    } finally {
      db.close();
    }
  }

  async clear(ownerUserId: string): Promise<void> {
    const db = await openDatabase();
    try {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(ownerUserId);
      await transactionDone(transaction);
    } finally {
      db.close();
    }
  }
}
