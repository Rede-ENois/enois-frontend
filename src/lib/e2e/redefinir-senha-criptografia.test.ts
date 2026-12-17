// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * "Esqueci a senha das conversas": o banner só reabria a privada com a senha que a cifrou. Quem
 * deixou a senha do login diferente da da criptografia e esqueceu esta última ficava sem saída.
 * A redefinição recifra a privada com a senha nova AQUI (o aparelho a guarda em claro), sem pedir
 * a antiga, e só envia depois de provar que a senha nova abre o que foi cifrado.
 */
const mocks = vi.hoisted(() => ({
  uploadKeypair: vi.fn(),
  reencryptKeypairs: vi.fn(),
  myKeypair: vi.fn(),
  keypairHistory: vi.fn(),
}));

// --- IndexedDB em memória, como o do key-manager.test.ts: o jsdom não traz um ---
const store = new Map<string, string>();
const fakeObjectStore = (mode: string) => ({
  put: (value: string, key: string) => {
    store.set(key, value);
    return { onsuccess: null, onerror: null };
  },
  get: (key: string) => {
    const req = {
      result: store.get(key) ?? null,
      onsuccess: null as (() => void) | null,
      onerror: null,
    };
    queueMicrotask(() => req.onsuccess?.());
    return req;
  },
  delete: (key: string) => {
    store.delete(key);
    return { onsuccess: null, onerror: null };
  },
  clear: () => {
    store.clear();
    return { onsuccess: null, onerror: null };
  },
});
const fakeTransaction = (mode: string) => {
  const tx = {
    objectStore: () => fakeObjectStore(mode),
    oncomplete: null as (() => void) | null,
    onerror: null,
  };
  queueMicrotask(() => tx.oncomplete?.());
  return tx;
};
vi.stubGlobal("indexedDB", {
  open: () => {
    const req = {
      result: {
        transaction: (_s: string, mode = "readonly") => fakeTransaction(mode),
        close: vi.fn(),
        createObjectStore: vi.fn(),
      },
      onupgradeneeded: null as (() => void) | null,
      onsuccess: null as (() => void) | null,
      onerror: null,
    };
    queueMicrotask(() => req.onsuccess?.());
    return req;
  },
});

vi.mock("@/lib/api/e2e", () => ({
  e2eApi: {
    uploadKeypair: mocks.uploadKeypair,
    reencryptKeypairs: mocks.reencryptKeypairs,
    myKeypair: mocks.myKeypair,
    keypairHistory: mocks.keypairHistory,
  },
}));

describe("redefinir a senha das conversas", () => {
  beforeEach(() => {
    sessionStorage.clear();
    store.clear();
    mocks.uploadKeypair.mockReset().mockResolvedValue({ id: "kp", status: "ACTIVE" });
    mocks.reencryptKeypairs.mockReset().mockResolvedValue({ status: "OK" });
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  // RSA-2048 + PBKDF2 são segundos por chamada: o teto padrão de 5 s é vermelho falso.
  vi.setConfig({ testTimeout: 30_000 });

  it("recifra com a senha nova sem pedir a antiga e marca a aba como redefinida", async () => {
    const { generateAndUpload, redefinirSenhaDaCriptografia } = await import("./key-manager");
    const { senhaRedefinidaNaAba } = await import("@/stores/senha-criptografia-redefinida.store");
    await generateAndUpload("senha-antiga-do-login");

    await expect(
      redefinirSenhaDaCriptografia("senha-das-conversas", "senha-das-conversas"),
    ).resolves.toBe(true);

    expect(mocks.reencryptKeypairs).toHaveBeenCalledTimes(1);
    const lote = mocks.reencryptKeypairs.mock.calls[0]![0] as Array<{
      publicKey: string;
      encryptedPrivateKey: string;
    }>;
    expect(lote).toHaveLength(1);
    // O envelope enviado abre com a senha NOVA — e não com a que cifrou o par antes.
    const { decryptPrivateKey } = await import("./crypto");
    await expect(
      decryptPrivateKey(lote[0]!.encryptedPrivateKey, "senha-das-conversas"),
    ).resolves.toBeTypeOf("string");
    await expect(
      decryptPrivateKey(lote[0]!.encryptedPrivateKey, "senha-antiga-do-login"),
    ).rejects.toBeTruthy();
    expect(senhaRedefinidaNaAba()).toBe(true);
  });

  it("senha digitada e confirmação diferentes não recifram nada", async () => {
    const { generateAndUpload, redefinirSenhaDaCriptografia } = await import("./key-manager");
    const { senhaRedefinidaNaAba } = await import("@/stores/senha-criptografia-redefinida.store");
    await generateAndUpload("senha-antiga-do-login");

    await expect(redefinirSenhaDaCriptografia("senha-nova-1", "senha-nova-2")).resolves.toBe(false);

    expect(mocks.reencryptKeypairs).not.toHaveBeenCalled();
    expect(senhaRedefinidaNaAba()).toBe(false);
  });

  it("aparelho sem a chave das conversas não tem o que redefinir", async () => {
    const { redefinirSenhaDaCriptografia } = await import("./key-manager");
    const { senhaRedefinidaNaAba } = await import("@/stores/senha-criptografia-redefinida.store");

    await expect(redefinirSenhaDaCriptografia("senha-nova-1", "senha-nova-1")).resolves.toBe(false);

    expect(mocks.reencryptKeypairs).not.toHaveBeenCalled();
    expect(senhaRedefinidaNaAba()).toBe(false);
  });

  it("o servidor recusando o reenvio não promete a senha nova", async () => {
    const { generateAndUpload, redefinirSenhaDaCriptografia } = await import("./key-manager");
    const { senhaRedefinidaNaAba } = await import("@/stores/senha-criptografia-redefinida.store");
    await generateAndUpload("senha-antiga-do-login");
    mocks.reencryptKeypairs.mockRejectedValueOnce(new Error("401"));

    await expect(redefinirSenhaDaCriptografia("senha-nova-1", "senha-nova-1")).resolves.toBe(false);
    expect(senhaRedefinidaNaAba()).toBe(false);
  });

  it("a marca da aba some quando a pessoa volta para as mensagens", async () => {
    const { generateAndUpload, redefinirSenhaDaCriptografia } = await import("./key-manager");
    const { senhaRedefinidaNaAba, limparSenhaRedefinidaNaAba } =
      await import("@/stores/senha-criptografia-redefinida.store");
    await generateAndUpload("senha-antiga-do-login");
    await redefinirSenhaDaCriptografia("senha-nova-1", "senha-nova-1");

    limparSenhaRedefinidaNaAba();

    expect(senhaRedefinidaNaAba()).toBe(false);
  });
});
