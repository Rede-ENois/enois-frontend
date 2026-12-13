// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O envelope da recifragem pendente: a senha nova atravessa a troca sem nunca ficar em claro.
 *
 * O que a aba guarda é só cifra: a senha em AES-256-GCM, e a chave do AES com o `iv` selados para
 * a pública do par ativo. Abre quem tem a privada do mesmo par (depois do relogin, com a sessão
 * nova); outra privada, envelope corrompido ou aba sem envelope caem no mesmo "não abre".
 */
const par = { privada: null as string | null, publica: null as string | null };

vi.mock("@/lib/e2e/key-manager", () => ({
  chaveLocalDaRecifragem: async () => par.privada,
  chavePublicaLocalDaRecifragem: async () => par.publica,
}));

const SENHA = "senha-nova-123";
const ABA = "enois:recifragem-envelope";

async function aparelhoNovo() {
  const { generateKeypair, exportPrivateKey, exportPublicKey } = await import("@/lib/e2e/crypto");
  const chaves = await generateKeypair();
  par.privada = await exportPrivateKey(chaves.privateKey);
  par.publica = await exportPublicKey(chaves.publicKey);
}

async function selar() {
  const { chavePublicaDaConta, guardarEnvelopeDaRecifragem } =
    await import("./senha-recifragem.store");
  await guardarEnvelopeDaRecifragem(SENHA, await chavePublicaDaConta());
}

async function abrirCom(privada: string | null) {
  const { abrirEnvelopeDaRecifragem } = await import("./senha-recifragem.store");
  if (!privada) return null;
  const { importPrivateKey } = await import("@/lib/e2e/crypto");
  return abrirEnvelopeDaRecifragem(await importPrivateKey(privada));
}

beforeEach(async () => {
  sessionStorage.clear();
  await aparelhoNovo();
});

describe("envelope da recifragem pendente", () => {
  it("a senha volta inteira para quem tem a privada do par que selou", async () => {
    await selar();
    expect(await abrirCom(par.privada)).toBe(SENHA);
  });

  it("na aba não aparece a senha nem a chave do AES, só cifra", async () => {
    await selar();
    const guardado = sessionStorage.getItem(ABA) ?? "";
    expect(guardado).toContain("cabeca");
    expect(guardado).not.toContain(SENHA);
    expect(guardado).not.toContain(btoa(SENHA));
    // A chave AES nunca vai crua: só o cabeçalho selado pela pública.
    const envelope = JSON.parse(guardado) as { cabeca: string; cifrado: string };
    expect(envelope.cabeca.length).toBeGreaterThan(0);
    expect(envelope.cifrado.length).toBeGreaterThan(btoa(SENHA).length);
  });

  it("cada selagem usa um `iv` novo — a mesma senha não dá o mesmo envelope", async () => {
    await selar();
    const primeiro = sessionStorage.getItem(ABA);
    await selar();
    expect(sessionStorage.getItem(ABA)).not.toBe(primeiro);
  });

  it("a privada de outro par (outra conta, outro aparelho) não abre", async () => {
    await selar();
    const outra = { ...par };
    await aparelhoNovo();
    expect(await abrirCom(par.privada)).toBeNull();
    // E o que estava na aba continua lá: a chave certa ainda abre depois.
    expect(await abrirCom(outra.privada)).toBe(SENHA);
  });

  it("descartar tira o envelope; abrir sem envelope é um 'não' limpo", async () => {
    const { descartarEnvelopeDaRecifragem, envelopeGuardado } =
      await import("./senha-recifragem.store");
    await selar();
    expect(envelopeGuardado()).toBe(true);

    descartarEnvelopeDaRecifragem();
    expect(envelopeGuardado()).toBe(false);
    expect(await abrirCom(par.privada)).toBeNull();
  });

  it("envelope corrompido não derruba a tela: devolve null", async () => {
    sessionStorage.setItem(ABA, '{"versao":1,"cabeca":"xyz","cifrado":"xyz"}');
    expect(await abrirCom(par.privada)).toBeNull();
    sessionStorage.setItem(ABA, "nem json");
    expect(await abrirCom(par.privada)).toBeNull();
  });

  it("sem par no aparelho o envelope não é selado", async () => {
    par.privada = null;
    par.publica = null;
    const { chavePublicaDaConta } = await import("./senha-recifragem.store");
    await expect(chavePublicaDaConta()).rejects.toThrow();
    expect(sessionStorage.getItem(ABA)).toBeNull();
  });
});
