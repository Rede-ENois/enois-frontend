const DATABASE_NAME = "enois-cooperative-network";
const DATABASE_VERSION = 4;
const IDENTITY_STORE = "browser-identities";
const EXECUTION_STORE = "execution-jobs";
const SECURITY_STORE = "security-state";
const EXECUTION_LEASES_STORE = "execution-leases";
const STORAGE_FRAGMENTS_STORE = "storage-fragments";
const STORAGE_KEYS_STORE = "storage-keys";
const STORAGE_LEDGER_STORE = "storage-ledger";

function indexedDb(): IDBFactory {
  const value = globalThis.indexedDB;
  if (!value) {
    throw new Error("IndexedDB indisponível neste navegador.");
  }
  return value;
}

/**
 * Abre o banco local do Browser Node (identidade + fila + segurança + armazenamento cooperativo).
 * A versão 3 adicionou `security-state` e `execution-leases`; a versão 4 adiciona os stores da
 * Etapa H (`storage-fragments`, `storage-keys` e `storage-ledger`) sem tocar nos já gravados.
 */
export function openCooperativeDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDb().open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDENTITY_STORE)) {
        db.createObjectStore(IDENTITY_STORE);
      }
      if (!db.objectStoreNames.contains(EXECUTION_STORE)) {
        db.createObjectStore(EXECUTION_STORE);
      }
      if (!db.objectStoreNames.contains(SECURITY_STORE)) {
        db.createObjectStore(SECURITY_STORE);
      }
      if (!db.objectStoreNames.contains(EXECUTION_LEASES_STORE)) {
        db.createObjectStore(EXECUTION_LEASES_STORE);
      }
      if (!db.objectStoreNames.contains(STORAGE_FRAGMENTS_STORE)) {
        db.createObjectStore(STORAGE_FRAGMENTS_STORE);
      }
      if (!db.objectStoreNames.contains(STORAGE_KEYS_STORE)) {
        db.createObjectStore(STORAGE_KEYS_STORE);
      }
      if (!db.objectStoreNames.contains(STORAGE_LEDGER_STORE)) {
        db.createObjectStore(STORAGE_LEDGER_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao abrir o IndexedDB."));
    request.onblocked = () => reject(new Error("IndexedDB bloqueado por outra aba."));
  });
}

export function indexedDbTransactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Falha no IndexedDB."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Transação do IndexedDB abortada."));
  });
}

export function indexedDbRequestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao ler o IndexedDB."));
  });
}

export const COOPERATIVE_DATABASE_STORES = {
  identity: IDENTITY_STORE,
  execution: EXECUTION_STORE,
  security: SECURITY_STORE,
  executionLeases: EXECUTION_LEASES_STORE,
  storageFragments: STORAGE_FRAGMENTS_STORE,
  storageKeys: STORAGE_KEYS_STORE,
  storageLedger: STORAGE_LEDGER_STORE,
} as const;
