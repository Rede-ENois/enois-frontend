/**
 * A senha nova que abre a recifragem pendente, guardada cifrada e sob a guarda da chave privada.
 *
 * A troca de senha revoga a sessão e o diálogo navega para o login — uma navegação de documento
 * inteiro, que apaga qualquer `let` de módulo. A recifragem só pode ser retomada com a sessão nova,
 * e fechá-la precisa da senha nova, que só a pessoa tem. A senha nunca fica em claro na aba: o que
 * atravessa a navegação é um envelope que só a privada da conta abre.
 *
 * O envelope tem duas camadas: a senha vai cifrada em AES-256-GCM por uma chave de uso único, e o
 * cabeçalho dessa chave (a chave crua + o `iv`) vai cifrado em RSA-OAEP para a PÚBLICA do par ativo
 * da conta. Só a privada correspondente abre — e, no aparelho, essa privada é guardada cifrada pela
 * senha de login (`chaveLocalDaRecifragem`). Então o envelope não abre antes do login, não abre com a
 * sessão de outra conta e não abre num aparelho que não é este — e some quando a retomada conclui.
 * Ele não vai para o disco nem para o servidor; morre com a aba.
 */
import type { SenhaRecifragemCabeca as Cabeca } from "@/types/stores/senha-recifragem-cabeca";
import type { SenhaRecifragemEnvelope as Envelope } from "@/types/stores/senha-recifragem-envelope";

const CHAVE_ENVELOPE = "enois:recifragem-envelope";

const texto = new TextEncoder();

function bytesBase64(bytes: Uint8Array): string {
  let bruto = "";
  for (const byte of bytes) bruto += String.fromCharCode(byte);
  return btoa(bruto);
}

function bytesDoBase64(base64: string): Uint8Array<ArrayBuffer> {
  const bruto = atob(base64);
  const bytes = new Uint8Array(bruto.length);
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i);
  return bytes;
}

function escrever(valor: string | null): void {
  if (typeof window === "undefined") return;
  if (valor === null) sessionStorage.removeItem(CHAVE_ENVELOPE);
  else sessionStorage.setItem(CHAVE_ENVELOPE, valor);
}

/**
/** Só para o estado: há envelope na aba? (não abre nada por si só) */
export function envelopeGuardado(): boolean {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem(CHAVE_ENVELOPE) !== null;
}

/**
 * A pública do par ativo da conta, no aparelho (`my-public-key`). É ela que sela o envelope; só a
 * privada correspondente — guardada aqui cifrada pela senha de login — abre. Sem o par, não nasce.
 */
export async function chavePublicaDaConta(): Promise<CryptoKey> {
  const { chavePublicaLocalDaRecifragem } = await import("@/lib/e2e/key-manager");
  const { importPublicKey } = await import("@/lib/e2e/crypto");
  const publica = await chavePublicaLocalDaRecifragem();
  if (!publica) throw new Error("aparelho sem chave E2E para guardar a senha da recifragem");
  return importPublicKey(publica);
}

/**
 * Sela a senha nova para a pública da conta (lida ANTES da troca, enquanto o par ativo é o que
 * abre o servidor depois) e deixa só o envelope na aba. A chave AES nasce e morre aqui: o que sai
 * dela é o cabeçalho envelopado para a pública; nada da senha nem da chave fica em claro.
 */
export async function guardarEnvelopeDaRecifragem(
  senha: string,
  publicaDaConta: CryptoKey,
): Promise<void> {
  const chave = (await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ])) as CryptoKey;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, chave, texto.encode(senha));
  const crua = new Uint8Array(await crypto.subtle.exportKey("raw", chave));
  const cabeca: Cabeca = { k: bytesBase64(crua), iv: bytesBase64(iv) };
  // A pública é RSA-OAEP (saída de 256 bytes), grande demais para servir de `iv`; por isso o
  // cabeçalho inteiro (chave + `iv`) vai numa cifra só.
  const cabecaCifrada = await crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicaDaConta,
    texto.encode(JSON.stringify(cabeca)),
  );
  const envelope: Envelope = {
    versao: 1,
    cabeca: bytesBase64(new Uint8Array(cabecaCifrada)),
    cifrado: bytesBase64(new Uint8Array(cifrado)),
  };
  escrever(JSON.stringify(envelope));
}

/**
 * Abre o envelope com a privada da sessão NOVA (depois do relogin). Devolve `null` — nunca lança —
 * quando não há envelope, quando a privada não é a mesma que o selou (outra conta, outro aparelho)
 * ou quando o envelope está corrompido.
 */
export async function abrirEnvelopeDaRecifragem(
  privadaDaSessao: CryptoKey,
): Promise<string | null> {
  if (!envelopeGuardado()) return null;
  try {
    const envelope = JSON.parse(sessionStorage.getItem(CHAVE_ENVELOPE) ?? "") as Envelope;
    const cabeca = JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "RSA-OAEP" },
          privadaDaSessao,
          bytesDoBase64(envelope.cabeca),
        ),
      ),
    ) as Cabeca;
    const chave = await crypto.subtle.importKey(
      "raw",
      bytesDoBase64(cabeca.k),
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );
    const senha = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytesDoBase64(cabeca.iv) },
      chave,
      bytesDoBase64(envelope.cifrado),
    );
    return new TextDecoder().decode(senha);
  } catch {
    return null;
  }
}

/** A retomada concluiu (ou o envelope não serve mais): sai da aba. */
export function descartarEnvelopeDaRecifragem(): void {
  escrever(null);
}
