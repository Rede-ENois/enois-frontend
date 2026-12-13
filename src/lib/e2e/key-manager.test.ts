// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  decryptPrivateKey,
  encryptPrivateKey,
  exportPrivateKey,
  exportPublicKey,
  generateKeypair,
} from "./crypto";

// --- Mock IndexedDB with a simple in-memory store ---
const store = new Map<string, string>();

const fakeObjectStore = (mode: string) => ({
  put: (value: string, key: string) => {
    store.set(key, value);
    return { onsuccess: null, onerror: null };
  },
  get: (key: string) => {
    const result = store.get(key) ?? null;
    const req = { result, onsuccess: null as (() => void) | null, onerror: null };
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

const fakeDb = {
  transaction: (_store: string, mode = "readonly") => fakeTransaction(mode),
  close: vi.fn(),
  createObjectStore: vi.fn(),
};

vi.stubGlobal("indexedDB", {
  open: () => {
    const req = {
      result: fakeDb,
      onupgradeneeded: null as (() => void) | null,
      onsuccess: null as (() => void) | null,
      onerror: null,
    };
    queueMicrotask(() => req.onsuccess?.());
    return req;
  },
});

// --- Mock e2eApi ---
const uploadKeypair = vi.fn().mockResolvedValue({ id: "kp_1", status: "ACTIVE" });
const reencryptKeypairs = vi.fn().mockResolvedValue({ status: "REENCRYPTED" });
const myKeypair = vi.fn();
const keypairHistory = vi.fn();

vi.mock("@/lib/api/e2e", () => ({
  e2eApi: {
    uploadKeypair: (...args: unknown[]) => uploadKeypair(...args),
    reencryptKeypairs: (...args: unknown[]) => reencryptKeypairs(...args),
    myKeypair: () => myKeypair(),
    keypairHistory: () => keypairHistory(),
  },
}));

// Estes testes fazem criptografia de verdade (RSA-2048 + PBKDF2 com 600 mil iterações por
// chamada), que custa segundos e varia com a máquina: o teto de 5s padrao vira vermelho falso.
const TEMPO_CRIPTO = 30_000;

describe("key-manager", () => {
  beforeEach(() => {
    store.clear();
    uploadKeypair.mockClear();
    // mockClear preserva as implementações empilhadas de testes anteriores: cada teste começa do
    // padrão (envelope enviado com sucesso), salvo quando ele mesmo define o próprio.
    reencryptKeypairs.mockReset().mockResolvedValue({ status: "REENCRYPTED" });
    myKeypair.mockClear();
    keypairHistory.mockClear();
  });

  it(
    "generateAndUpload stores keys locally and uploads to server",
    async () => {
      const { generateAndUpload, getLocalPrivateKey, getLocalPublicKey, hasLocalKeys } =
        await import("./key-manager");

      await generateAndUpload("senha123");

      expect(uploadKeypair).toHaveBeenCalledOnce();
      const [publicKey, encryptedPrivateKey, algorithm] = uploadKeypair.mock.calls[0];
      expect(publicKey).toBeTruthy();
      expect(encryptedPrivateKey).toBeTruthy();
      expect(algorithm).toBe("RSA-OAEP");

      expect(await hasLocalKeys()).toBe(true);
      expect(await getLocalPrivateKey()).toBeTruthy();
      expect(await getLocalPublicKey()).toBeTruthy();
    },
    TEMPO_CRIPTO,
  );

  it(
    "syncKeysOnLogin não gera par novo por cima de um par local quando o servidor está sem keypair",
    async () => {
      const { syncKeysOnLogin, getLocalPublicKey } = await import("./key-manager");

      // O aparelho tem um par que abre o que chegou cifrado para ele; o servidor nunca recebeu.
      const local = await generateKeypair();
      store.set("my-public-key", await exportPublicKey(local.publicKey));
      store.set("my-private-key", await exportPrivateKey(local.privateKey));
      myKeypair.mockRejectedValue(new Error("404"));

      await syncKeysOnLogin("senha");

      // Gerar outro no login jogaria fora a privada e as mensagens antigas ficariam ilegíveis.
      expect(uploadKeypair).not.toHaveBeenCalled();
      expect(await getLocalPublicKey()).toBe(await exportPublicKey(local.publicKey));
    },
    TEMPO_CRIPTO,
  );

  it(
    "restoreFromBackup downloads and decrypts the keypair",
    async () => {
      const { restoreFromBackup, getLocalPrivateKey, getLocalPublicKey } =
        await import("./key-manager");

      // Prepare a real keypair on the "server"
      const keypair = await generateKeypair();
      const pubBase64 = await exportPublicKey(keypair.publicKey);
      const privBase64 = await exportPrivateKey(keypair.privateKey);
      const encrypted = await encryptPrivateKey(privBase64, "minha-senha");

      keypairHistory.mockResolvedValue([
        {
          id: "kp_1",
          publicKey: pubBase64,
          encryptedPrivateKey: encrypted,
          algorithm: "RSA-OAEP",
          active: true,
          createdAt: "2026-11-10T00:00:00Z",
        },
      ]);

      await restoreFromBackup("minha-senha");

      expect(await getLocalPrivateKey()).toBe(privBase64);
      expect(await getLocalPublicKey()).toBe(pubBase64);
    },
    TEMPO_CRIPTO,
  );

  it(
    "restoreFromBackup fails with wrong password",
    async () => {
      const { restoreFromBackup } = await import("./key-manager");

      const keypair = await generateKeypair();
      const pubBase64 = await exportPublicKey(keypair.publicKey);
      const privBase64 = await exportPrivateKey(keypair.privateKey);
      const encrypted = await encryptPrivateKey(privBase64, "senha-certa");

      keypairHistory.mockResolvedValue([
        {
          id: "kp_1",
          publicKey: pubBase64,
          encryptedPrivateKey: encrypted,
          algorithm: "RSA-OAEP",
          active: true,
          createdAt: "2026-11-10T00:00:00Z",
        },
      ]);

      await expect(restoreFromBackup("senha-errada")).rejects.toThrow();
    },
    TEMPO_CRIPTO,
  );

  it(
    "clearLocalKeys removes all keys from IndexedDB",
    async () => {
      const { generateAndUpload, clearLocalKeys, hasLocalKeys } = await import("./key-manager");

      await generateAndUpload("senha123");
      expect(await hasLocalKeys()).toBe(true);

      await clearLocalKeys();
      expect(await hasLocalKeys()).toBe(false);
    },
    TEMPO_CRIPTO,
  );

  it(
    "syncKeysOnLogin restores when local key differs from server",
    async () => {
      const { syncKeysOnLogin, getLocalPublicKey } = await import("./key-manager");

      // Generate a keypair and put a DIFFERENT key locally
      const keypair = await generateKeypair();
      const pubBase64 = await exportPublicKey(keypair.publicKey);
      const privBase64 = await exportPrivateKey(keypair.privateKey);
      const encrypted = await encryptPrivateKey(privBase64, "senha");

      store.set("my-public-key", "chave-local-diferente");
      store.set("my-private-key", "privada-local");

      myKeypair.mockResolvedValue({
        publicKey: pubBase64,
        encryptedPrivateKey: encrypted,
        algorithm: "RSA-OAEP",
      });
      keypairHistory.mockRejectedValue(new Error("sem histórico"));

      await syncKeysOnLogin("senha");

      // After sync, local public key should match server
      expect(await getLocalPublicKey()).toBe(pubBase64);
    },
    TEMPO_CRIPTO,
  );

  it(
    "syncKeysOnLogin skips when local key matches server",
    async () => {
      const { syncKeysOnLogin } = await import("./key-manager");

      const keypair = await generateKeypair();
      const pubBase64 = await exportPublicKey(keypair.publicKey);
      const privBase64 = await exportPrivateKey(keypair.privateKey);
      const encrypted = await encryptPrivateKey(privBase64, "senha");

      // Put the SAME key locally
      store.set("my-public-key", pubBase64);
      store.set("my-private-key", privBase64);

      myKeypair.mockResolvedValue({
        publicKey: pubBase64,
        encryptedPrivateKey: encrypted,
        algorithm: "RSA-OAEP",
      });

      store.set("rewrap-pendente", "chaves-parciais");
      await syncKeysOnLogin("senha");

      // myKeypair called but restoreFromBackup should NOT have been called
      // (no decrypt needed since keys match)
      expect(myKeypair).toHaveBeenCalledOnce();
      // E NADA e reenviado aqui: a troca de senha ja revogou a sessao, e este passo roda antes de
      // a sessao nova existir — o POST sairia com 401. Quem retoma e `retomarRecifragemPendente`,
      // numa tela autenticada (teste abaixo).
      expect(reencryptKeypairs).not.toHaveBeenCalled();
      expect(store.get("rewrap-pendente")).toBe("chaves-parciais");
    },
    TEMPO_CRIPTO,
  );

  it(
    "login sem pendência marcada não reenvia as chaves a cada entrada",
    async () => {
      const { syncKeysOnLogin } = await import("./key-manager");

      const keypair = await generateKeypair();
      const pubBase64 = await exportPublicKey(keypair.publicKey);
      const privBase64 = await exportPrivateKey(keypair.privateKey);
      store.set("my-public-key", pubBase64);
      store.set("my-private-key", privBase64);

      myKeypair.mockResolvedValue({
        publicKey: pubBase64,
        encryptedPrivateKey: await encryptPrivateKey(privBase64, "senha-nova"),
        algorithm: "RSA-OAEP",
      });

      // Sem pendência marcada, o login não faz envio nenhum: nada de POST de rede a cada login.
      await expect(syncKeysOnLogin("senha-nova")).resolves.toBeUndefined();
      expect(reencryptKeypairs).not.toHaveBeenCalled();
      expect(store.has("rewrap-pendente")).toBe(false);
    },
    TEMPO_CRIPTO,
  );

  it("a pública e a privada do par ativo ficam legíveis para o envelope da recifragem", async () => {
    const { chavePublicaLocalDaRecifragem, chaveLocalDaRecifragem } = await import("./key-manager");
    // Sem par no aparelho, as duas dizem "não" — quem sela o envelope não inventa chave.
    expect(await chavePublicaLocalDaRecifragem()).toBeNull();
    expect(await chaveLocalDaRecifragem()).toBeNull();

    const par = await generateKeypair();
    const publica = await exportPublicKey(par.publicKey);
    const privada = await exportPrivateKey(par.privateKey);
    store.set("my-public-key", publica);
    store.set("my-private-key", privada);

    expect(await chavePublicaLocalDaRecifragem()).toBe(publica);
    expect(await chaveLocalDaRecifragem()).toBe(privada);
  });

  it("marcar a recifragem pendente é idempotente e não sobrescreve o estado já gravado", async () => {
    const { registrarRecifragemPendente, pendingRewrap } = await import("./key-manager");

    await registrarRecifragemPendente();
    expect(await pendingRewrap()).not.toBeNull();
    expect(store.get("rewrap-pendente")).toBe("chaves");

    // Uma troca seguinte que parou depois da ativa não regride para "chaves".
    store.set("rewrap-pendente", "chaves-parciais");
    await registrarRecifragemPendente();
    expect(store.get("rewrap-pendente")).toBe("chaves-parciais");
  });

  it(
    "retomada com a sessão nova conclui o envio pendente e apaga a marca",
    async () => {
      const { retomarRecifragemPendente, pendingRewrap } = await import("./key-manager");

      const { privAtiva, privAntiga } = await aparelhoComDuasGeracoes();
      store.set("rewrap-pendente", "chaves-parciais");

      expect(await retomarRecifragemPendente("senha-nova")).toBe(true);

      // Um POST, na ordem da fila: a ativa primeiro, o histórico depois.
      expect(reencryptKeypairs).toHaveBeenCalledOnce();
      const [envelopes] = reencryptKeypairs.mock.calls[0] as [
        Array<{ publicKey: string; encryptedPrivateKey: string }>,
      ];
      expect(envelopes).toHaveLength(2);
      expect(await decryptPrivateKey(envelopes[0]!.encryptedPrivateKey, "senha-nova")).toBe(
        privAtiva,
      );
      expect(await decryptPrivateKey(envelopes[1]!.encryptedPrivateKey, "senha-nova")).toBe(
        privAntiga,
      );
      // Concluído: a próxima entrada não tenta de novo.
      expect(await pendingRewrap()).toBeNull();
    },
    TEMPO_CRIPTO,
  );

  it(
    "retomada que o servidor recusa (501/401, outra senha) mantém a marca para a próxima entrada",
    async () => {
      const { retomarRecifragemPendente, pendingRewrap } = await import("./key-manager");

      await aparelhoComDuasGeracoes();
      store.set("rewrap-pendente", "chaves");
      reencryptKeypairs.mockRejectedValueOnce(new Error("401 Unauthorized"));

      // Nem conclui nem derruba a tela; a pendência fica dita e a próxima entrada tenta outra vez.
      // O primeiro lote (a ativa) cai inteiro: nada foi confirmado nesta tentativa. A marca
      // continua "chaves" — o que esta tentativa não provou não pode virar promessa, e a próxima
      // entrada segue tentando.
      expect(await retomarRecifragemPendente("senha-errada")).toBe(false);
      expect(await pendingRewrap()).toBe("chaves");
    },
    // 2 + 50 chaves RSA no jsdom: o Vitest sozinho pesa em máquina carregada.
    TEMPO_CRIPTO * 4,
  );

  it(
    "sem marca, a retomada não chama o servidor",
    async () => {
      const { retomarRecifragemPendente } = await import("./key-manager");

      await aparelhoComDuasGeracoes();

      expect(await retomarRecifragemPendente("senha-nova")).toBe(false);
      expect(reencryptKeypairs).not.toHaveBeenCalled();
    },
    TEMPO_CRIPTO,
  );

  it(
    "restoreFromBackup guarda também as privadas antigas do histórico do servidor",
    async () => {
      const { restoreFromBackup, getAllPrivateKeys, getLocalPrivateKey, getLocalPublicKey } =
        await import("./key-manager");

      // Duas gerações no servidor: a antiga já INATIVA e a atual ativa, ambas cifradas com a
      // mesma senha (é a senha da conta no generateAndUpload de cada geração).
      const senha = "senha-da-conta";
      const antigo = await generateKeypair();
      const atual = await generateKeypair();
      const antigoPub = await exportPublicKey(antigo.publicKey);
      const antigoPriv = await exportPrivateKey(antigo.privateKey);
      const atualPub = await exportPublicKey(atual.publicKey);
      const atualPriv = await exportPrivateKey(atual.privateKey);

      keypairHistory.mockResolvedValue([
        {
          id: "kp_2",
          publicKey: atualPub,
          encryptedPrivateKey: await encryptPrivateKey(atualPriv, senha),
          algorithm: "RSA-OAEP",
          active: true,
          createdAt: "2026-11-10T00:00:00Z",
        },
        {
          id: "kp_1",
          publicKey: antigoPub,
          encryptedPrivateKey: await encryptPrivateKey(antigoPriv, senha),
          algorithm: "RSA-OAEP",
          active: false,
          createdAt: "2026-10-01T00:00:00Z",
        },
      ]);

      await restoreFromBackup(senha);

      // O par ativo é o principal.
      expect(await getLocalPrivateKey()).toBe(atualPriv);
      expect(await getLocalPublicKey()).toBe(atualPub);
      // E a privada da geração antiga vem junto: é ela que abre as mensagens da época dela.
      const todas = await getAllPrivateKeys();
      expect(todas[0]).toBe(atualPriv);
      expect(todas).toContain(antigoPriv);
    },
    TEMPO_CRIPTO,
  );

  it(
    "restoreFromBackup segue funcionando quando o histórico não está disponível",
    async () => {
      const { restoreFromBackup, getAllPrivateKeys, getLocalPublicKey } =
        await import("./key-manager");

      const senha = "senha";
      const keypair = await generateKeypair();
      const pubBase64 = await exportPublicKey(keypair.publicKey);
      const privBase64 = await exportPrivateKey(keypair.privateKey);

      keypairHistory.mockRejectedValue(new Error("endpoint indisponível"));
      myKeypair.mockResolvedValue({
        publicKey: pubBase64,
        encryptedPrivateKey: await encryptPrivateKey(privBase64, senha),
        algorithm: "RSA-OAEP",
      });

      await restoreFromBackup(senha);

      expect(await getLocalPublicKey()).toBe(pubBase64);
      expect(await getAllPrivateKeys()).toEqual([privBase64]);
    },
    TEMPO_CRIPTO,
  );

  it(
    "restoreFromBackup não derruba a ativa quando a senha não abre uma geração antiga",
    async () => {
      const { restoreFromBackup, getLocalPrivateKey, getLocalPublicKey } =
        await import("./key-manager");

      // Ativa cifrada com a senha atual; antiga cifrada com a senha de ANTES da troca.
      const senhaAtual = "senha-atual";
      const antigo = await generateKeypair();
      const atual = await generateKeypair();
      const antigoPriv = await exportPrivateKey(antigo.privateKey);
      const atualPub = await exportPublicKey(atual.publicKey);
      const atualPriv = await exportPrivateKey(atual.privateKey);

      keypairHistory.mockResolvedValue([
        {
          id: "kp_2",
          publicKey: atualPub,
          encryptedPrivateKey: await encryptPrivateKey(atualPriv, senhaAtual),
          algorithm: "RSA-OAEP",
          active: true,
          createdAt: "2026-11-10T00:00:00Z",
        },
        {
          id: "kp_1",
          publicKey: await exportPublicKey(antigo.publicKey),
          encryptedPrivateKey: await encryptPrivateKey(antigoPriv, "senha-velha"),
          algorithm: "RSA-OAEP",
          active: false,
          createdAt: "2026-10-01T00:00:00Z",
        },
      ]);

      await restoreFromBackup(senhaAtual);

      expect(await getLocalPrivateKey()).toBe(atualPriv);
      expect(await getLocalPublicKey()).toBe(atualPub);
    },
    TEMPO_CRIPTO,
  );

  it(
    "generateAndUpload arquiva a chave anterior antes de substituir",
    async () => {
      const { generateAndUpload, getAllPrivateKeys } = await import("./key-manager");

      await generateAndUpload("primeira-senha");
      const privAntiga = store.get("my-private-key")!;

      await generateAndUpload("segunda-senha");

      // A rotação não pode matar a privada que abria as mensagens até agora.
      const todas = await getAllPrivateKeys();
      expect(todas).toContain(privAntiga);
      expect(todas[0]).not.toBe(privAntiga);
    },
    TEMPO_CRIPTO,
  );

  it(
    "isE2eReady reprova chave local que não é mais a ativa no servidor",
    async () => {
      const { isE2eReady } = await import("./key-manager");

      const keypair = await generateKeypair();
      store.set("my-public-key", await exportPublicKey(keypair.publicKey));
      store.set("my-private-key", await exportPrivateKey(keypair.privateKey));

      myKeypair.mockResolvedValue({
        publicKey: "chave-mais-nova-do-servidor",
        encryptedPrivateKey: "x",
        algorithm: "RSA-OAEP",
      });

      expect(await isE2eReady()).toBe(false);
    },
    TEMPO_CRIPTO,
  );

  it(
    "isE2eReady aprova quando a pública local é a ativa no servidor",
    async () => {
      const { isE2eReady } = await import("./key-manager");

      const keypair = await generateKeypair();
      const pubBase64 = await exportPublicKey(keypair.publicKey);
      store.set("my-public-key", pubBase64);
      store.set("my-private-key", await exportPrivateKey(keypair.privateKey));

      myKeypair.mockResolvedValue({
        publicKey: pubBase64,
        encryptedPrivateKey: "x",
        algorithm: "RSA-OAEP",
      });

      expect(await isE2eReady()).toBe(true);
    },
    TEMPO_CRIPTO,
  );

  // Troca ou reset de senha: as privadas voltam pelo servidor abertas SÓ pela senha nova.
  // A que fica sem recifragem é a que "sumiu" num aparelho novo.
  async function aparelhoComDuasGeracoes() {
    const ativa = await generateKeypair();
    const antiga = await generateKeypair();
    const pubAtiva = await exportPublicKey(ativa.publicKey);
    const privAtiva = await exportPrivateKey(ativa.privateKey);
    const pubAntiga = await exportPublicKey(antiga.publicKey);
    const privAntiga = await exportPrivateKey(antiga.privateKey);

    store.set("my-public-key", pubAtiva);
    store.set("my-private-key", privAtiva);
    // O aparelho guarda uma cópia da privada sob cada geração, como o restore faz.
    store.set(`priv:${pubAtiva}`, privAtiva);
    store.set(`priv:${pubAntiga}`, privAntiga);
    store.set("my-history-keys", JSON.stringify([pubAntiga]));
    return { pubAtiva, privAtiva, pubAntiga, privAntiga };
  }

  async function abrirEnvelope(base64: string, senha: string) {
    return decryptPrivateKey(base64, senha);
  }

  it(
    "reencryptAllAndUpload recifra o par ativo E o histórico com a senha nova",
    async () => {
      const { reencryptAllAndUpload } = await import("./key-manager");
      const { pubAtiva, privAtiva, pubAntiga, privAntiga } = await aparelhoComDuasGeracoes();

      const enviadas = await reencryptAllAndUpload("nova-1234");

      expect(enviadas).toBe(2);
      expect(reencryptKeypairs).toHaveBeenCalledTimes(1);
      // Concluído: nenhuma marca sobra para o próximo login tentar de novo.
      expect(store.has("rewrap-pendente")).toBe(false);
      const envelopes = reencryptKeypairs.mock.calls[0][0] as Array<{
        publicKey: string;
        encryptedPrivateKey: string;
      }>;
      expect(envelopes.map((e) => e.publicKey).sort()).toEqual([pubAtiva, pubAntiga].sort());

      // A senha NOVA abre as duas; a antiga não abre mais.
      for (const envelope of envelopes) {
        const esperada = envelope.publicKey === pubAtiva ? privAtiva : privAntiga;
        expect(await abrirEnvelope(envelope.encryptedPrivateKey, "nova-1234")).toBe(esperada);
        await expect(abrirEnvelope(envelope.encryptedPrivateKey, "velha")).rejects.toThrow();
      }
    },
    TEMPO_CRIPTO,
  );

  it(
    "reencryptAllAndUpload corta em lotes de 50 com a ativa PRIMEIRO",
    async () => {
      const { reencryptAllAndUpload, REENCRYPT_BATCH_SIZE } = await import("./key-manager");
      const privadaReusada = await exportPrivateKey((await generateKeypair()).privateKey);
      const { pubAtiva } = await aparelhoComDuasGeracoes();
      // 50 gerações com a MESMA privada (um envelope só): gerar 50 RSA de verdade é lento e o
      // que este teste mede é o corte e a ordem dos lotes, não a cifra.
      const cifragem = vi.spyOn(await import("./crypto"), "encryptPrivateKey");
      for (let i = 0; i < REENCRYPT_BATCH_SIZE; i++) {
        // Privada de verdade: gerar 50 RSA é lento, então a mesma serve para todas as gerações.
        store.set(`priv:hist-${i}`, privadaReusada);
      }
      store.set(
        "my-history-keys",
        JSON.stringify(Array.from({ length: 50 }, (_, i) => `hist-${i}`)),
      );

      const enviadas = await reencryptAllAndUpload("nova-1234");

      // 51 gerações: 50 no primeiro lote (com a ativa na frente) + 1 no segundo.
      expect(enviadas).toBe(51);
      expect(reencryptKeypairs).toHaveBeenCalledTimes(2);
      const primeiro = reencryptKeypairs.mock.calls[0][0] as Array<{ publicKey: string }>;
      const segundo = reencryptKeypairs.mock.calls[1][0] as Array<{ publicKey: string }>;
      expect(primeiro).toHaveLength(50);
      expect(segundo).toHaveLength(1);
      expect(primeiro[0]!.publicKey).toBe(pubAtiva);
      // A mesma privada em 50 gerações vira UM envelope reutilizado, não 50 cifragens.
      expect(cifragem).toHaveBeenCalledTimes(2);
      cifragem.mockRestore();
    },
    TEMPO_CRIPTO,
  );

  it(
    "lote que falha no meio diz quantas gerações já foram recifradas",
    async () => {
      const { reencryptAllAndUpload, RecifragemParcialError, REENCRYPT_BATCH_SIZE } =
        await import("./key-manager");
      const privadaReusada = await exportPrivateKey((await generateKeypair()).privateKey);
      await aparelhoComDuasGeracoes();
      for (let i = 0; i < REENCRYPT_BATCH_SIZE; i++) {
        // Privada de verdade: gerar 50 RSA é lento, então a mesma serve para todas as gerações.
        store.set(`priv:hist-${i}`, privadaReusada);
      }
      store.set(
        "my-history-keys",
        JSON.stringify(Array.from({ length: 50 }, (_, i) => `hist-${i}`)),
      );
      // O primeiro lote entra; o segundo cai. A marca é lida no momento de cada POST: ela só pode
      // dizer "parcial" depois de a resposta do primeiro lote confirmar a ativa (o aviso de login lê
      // a marca, não a intenção do envio).
      const marcasDuranteOEnvio: Array<string | null> = [];
      reencryptKeypairs
        .mockImplementationOnce(async () => {
          marcasDuranteOEnvio.push(store.get("rewrap-pendente") ?? null);
          return { status: "REENCRYPTED" };
        })
        .mockImplementationOnce(async () => {
          marcasDuranteOEnvio.push(store.get("rewrap-pendente") ?? null);
          throw new Error("timeout");
        });

      const erro = await reencryptAllAndUpload("nova-1234").catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(RecifragemParcialError);
      expect(erro).toMatchObject({ enviadas: 50, total: 51, ativaRecifrada: true });
      expect(marcasDuranteOEnvio).toEqual(["chaves", "chaves-parciais"]);
    },
    TEMPO_CRIPTO,
  );

  it(
    "falha do PRIMEIRO lote que leva a ativa não promete 'chaves-parciais' sem confirmação",
    async () => {
      const { reencryptAllAndUpload, RecifragemParcialError, pendingRewrap } =
        await import("./key-manager");

      const { pubAntiga, privAntiga } = await aparelhoComDuasGeracoes();
      // O primeiro lote (ativa + hist-0) cai inteiro, antes de o servidor confirmar geração.
      reencryptKeypairs.mockRejectedValueOnce(new Error("rede"));

      const erro = await reencryptAllAndUpload("nova-1234").catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(RecifragemParcialError);
      expect(erro).toMatchObject({ enviadas: 0, ativaRecifrada: false });
      // A ativa viaja no primeiro lote, mas o lote caiu inteiro: nada foi confirmado no servidor e
      // a marca não pode dizer "as mensagens de agora já abrem". "chaves" é o aviso honesto — só o
      // histórico e a ativa, recifrados no próximo envio confirmado, sobem a marca para "parcial".
      expect(await pendingRewrap()).toBe("chaves");
      // A privada antiga continua no aparelho para a retomada.
      expect(store.get(`priv:${pubAntiga}`)).toBe(privAntiga);
    },
    TEMPO_CRIPTO,
  );

  it(
    "lote que falha DEPOIS do primeiro deixa a pendência como 'chaves-parciais' (ativa recifrada)",
    async () => {
      const { reencryptAllAndUpload, RecifragemParcialError, REENCRYPT_BATCH_SIZE, pendingRewrap } =
        await import("./key-manager");

      const { pubAtiva, privAtiva, pubAntiga } = await aparelhoComDuasGeracoes();
      // O payload precisa passar de um lote (a ativa ocupa uma vaga): 50 gerações distintas no
      // índice, cada uma com a privada guardada, dão 51 envelopes em dois lotes.
      const geracoes: string[] = [];
      for (let i = 0; i < REENCRYPT_BATCH_SIZE; i++) {
        const par = await generateKeypair();
        const pub = await exportPublicKey(par.publicKey);
        store.set(`priv:${pub}`, await exportPrivateKey(par.privateKey));
        geracoes.push(pub);
      }
      store.set("my-history-keys", JSON.stringify([pubAntiga, ...geracoes]));

      reencryptKeypairs
        .mockResolvedValueOnce({ status: "REENCRYPTED" })
        .mockRejectedValueOnce(new Error("timeout"));

      const erro = await reencryptAllAndUpload("nova-1234").catch((e: unknown) => e);
      expect(erro).toBeInstanceOf(RecifragemParcialError);
      expect(erro).toMatchObject({
        enviadas: REENCRYPT_BATCH_SIZE,
        total: 52,
        ativaRecifrada: true,
      });

      const capturas = reencryptKeypairs.mock.calls.map(
        (call) => call[0] as Array<{ publicKey: string; encryptedPrivateKey: string }>,
      );
      expect(capturas).toHaveLength(2);
      // O primeiro lote leva a ativa; o segundo cai e não a carrega de novo.
      expect(capturas[0]![0]!.publicKey).toBe(pubAtiva);
      expect(capturas[1]!.some((e) => e.publicKey === pubAtiva)).toBe(false);
      expect(await decryptPrivateKey(capturas[0]![0]!.encryptedPrivateKey, "nova-1234")).toBe(
        privAtiva,
      );
      // O que faltou é só histórico: a ativa (e o resto do primeiro lote) já está confirmada.
      expect(await pendingRewrap()).toBe("chaves-parciais");
    },
    // 2 + 50 chaves RSA no jsdom: o Vitest sozinho pesa em máquina carregada.
    TEMPO_CRIPTO * 4,
  );

  it(
    "envio confirmado inteiro não deixa marca: a pendência só existe quando o envio parou",
    async () => {
      const { reencryptAllAndUpload, pendingRewrap } = await import("./key-manager");

      await aparelhoComDuasGeracoes();

      expect(await reencryptAllAndUpload("nova-1234")).toBe(2);
      expect(reencryptKeypairs).toHaveBeenCalledOnce();
      expect(await pendingRewrap()).toBeNull();
    },
    TEMPO_CRIPTO,
  );

  it(
    "reencryptAllAndUpload sem chaves locais é no-op e não chama o servidor",
    async () => {
      const { reencryptAllAndUpload } = await import("./key-manager");

      expect(await reencryptAllAndUpload("nova-1234")).toBe(0);
      expect(reencryptKeypairs).not.toHaveBeenCalled();
    },
    TEMPO_CRIPTO,
  );
});
