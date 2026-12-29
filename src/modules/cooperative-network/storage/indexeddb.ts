const DATABASE_NAME = "enois-cooperative-network";
const DATABASE_VERSION = 2;
const IDENTITY_STORE = "browser-identities";
const EXECUTION_STORE = "execution-jobs";

function indexedDb(): IDBFactory {
  const value = globalThis.indexedDB;
  if (!value) {
    throw new Error("IndexedDB indisponível neste navegador.");
  }
  return value;
}

/**
 * Abre o banco local do Browser Node (identidade + fila de execução). A versão 2 cria o store
 * `execution-jobs` sem tocar em identidades já gravadas na versão 1; qualquer módulo pode abrir
 * primeiro porque o `onupgradeneeded` garante os dois stores.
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
} as const;
