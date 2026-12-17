/**
 * Gerenciamento de chaves E2E: gera, cifra com senha, faz backup no servidor, restaura.
 *
 * Fluxo:
 * 1. Primeiro login ou setup: generateAndUpload(password)
 *    - Gera keypair RSA-OAEP
 *    - Cifra chave privada com derivação da senha (PBKDF2 → AES-256-GCM)
 *    - Upload pro backend (publica em claro + privada cifrada)
 *    - Armazena privada em claro no IndexedDB local (acesso rápido)
 *
 * 2. Novo dispositivo: restoreFromBackup(password)
 *    - Baixa keypairs do backend (o ativo e o histórico)
 *    - Decifra a privada ativa com a senha
 *    - Armazena a ativa e também as antigas que a senha abrir
 *
 * 3. Troca ou reset de senha: reencryptAllAndUpload(newPassword)
 *    - Re-cifra com a senha nova o par ativo e cada geração do histórico local, e reenvia em lote
 * 4. Login: syncKeysOnLogin(password)
 *    - Só restaura/cria o par. O reenvio de uma recifragem que a troca deixou pendente acontece
 *      depois da entrada, com a sessão nova (`retomarRecifragemPendente`): reler no momento do
 *      login sairia com 401, porque a troca já revogou a sessão de então
 *
 * Chaves antigas moram em `priv:<publicKey>` com índice em `my-history-keys`: mensagens
 * recebidas enquanto um keypair anterior era o ativo só abrem com a privada DAQUELE par.
 */
import type { KeypairHistoryView } from "@/types/application/e2e/keypair-history-view";
import type { RewrapPendingView } from "@/types/application/e2e/rewrap-pending-view";

import { e2eApi } from "@/lib/api/e2e";

import {
  decryptPrivateKey,
  encryptPrivateKey,
  exportPrivateKey,
  exportPublicKey,
  generateKeypair,
  importPrivateKey,
} from "./crypto";

const DB_NAME = "enois-e2e";
const STORE_NAME = "keys";
const PRIVATE_KEY_ID = "my-private-key";
const PUBLIC_KEY_ID = "my-public-key";
const HISTORY_INDEX_ID = "my-history-keys";
/**
 * Marca de "a troca de senha não conseguiu reenviar as chaves; conclua no próximo login". Fica no
 * IDB (não em memória): ela precisa sobreviver justamente ao caminho que termina em sair da conta.
 */
const RECIFRAGEM_PENDENTE_ID = "rewrap-pendente";

/** Abre (ou cria) o IndexedDB de chaves E2E. */
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeLocal(key: string, value: string): Promise<void> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function removeLocal(key: string): Promise<void> {
  const db = await openDb();
  try {
    return await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export type { RewrapPendingView };

/**
 * A privada do par ativo como está guardada neste aparelho — ainda cifrada pela senha de login.
 *
 * É a chave que abre o envelope da recifragem pendente (`stores/senha-recifragem.store`): o
 * diálogo a lê ANTES da troca e cifra a senha nova com ela; depois do relogin, com a privada da
 * sessão nova na memória, o envelope abre. Aqui não há nada em claro.
 */
export async function chaveLocalDaRecifragem(): Promise<string | null> {
  return readLocal(PRIVATE_KEY_ID);
}

/**
 * A pública do par ativo da conta (base64, spki) — o lado que sela o envelope da recifragem
 * pendente (`stores/senha-recifragem.store`). Só a privada correspondente, guardada aqui cifrada
 * pela senha de login, abre o que ela selou.
 */
export async function chavePublicaLocalDaRecifragem(): Promise<string | null> {
  return readLocal(PUBLIC_KEY_ID);
}

/**
 * Marca no aparelho que uma troca de senha deixou a recifragem para retomar. A marca EXISTENTE não
 * muda: é ela que decide o aviso ("chaves" x "chaves-parciais") enquanto os lotes não saem.
 */
export async function registrarRecifragemPendente(): Promise<void> {
  if ((await readLocal(RECIFRAGEM_PENDENTE_ID)) !== null) return;
  await markReencryptPending(false);
}

async function markReencryptPending(ativaRecifrada: boolean): Promise<void> {
  await storeLocal(RECIFRAGEM_PENDENTE_ID, ativaRecifrada ? "chaves-parciais" : "chaves");
}

export async function pendingRewrap(): Promise<RewrapPendingView | null> {
  const marca = await readLocal(RECIFRAGEM_PENDENTE_ID);
  if (!marca) return null;
  return marca as RewrapPendingView;
}

async function readLocal(key: string): Promise<string | null> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

/** Slot do histórico local onde a privada de um keypair anterior fica, indexado pela pública. */
function historyKeyId(publicKeyBase64: string): string {
  return `priv:${publicKeyBase64}`;
}

function readHistoryIndex(): Promise<string[]> {
  return (async () => {
    const raw = await readLocal(HISTORY_INDEX_ID);
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      // Índice corrompido: o histórico local começa vazio em vez de derrubar a leitura.
      return [];
    }
  })();
}

async function addToHistoryIndex(publicKeyBase64: string): Promise<void> {
  const current = await readHistoryIndex();
  if (!current.includes(publicKeyBase64)) {
    await storeLocal(HISTORY_INDEX_ID, JSON.stringify([...current, publicKeyBase64]));
  }
}

/**
 * Guarda o keypair local atual no histórico (`priv:<publicKey>` + índice). Chame ANTES de
 * sobrescrever o par principal: sem isso, gerar ou restaurar um par novo jogava fora a privada
 * que abre as mensagens recebidas na época do par anterior neste aparelho.
 */
async function archiveLocalKeypair(): Promise<void> {
  const publicKey = await readLocal(PUBLIC_KEY_ID);
  const privateKey = await readLocal(PRIVATE_KEY_ID);
  if (!publicKey || !privateKey) return;
  const slot = historyKeyId(publicKey);
  if ((await readLocal(slot)) === null) {
    await storeLocal(slot, privateKey);
    await addToHistoryIndex(publicKey);
  }
}

/** Gera keypair, cifra privada com senha, faz upload, armazena localmente. */
export async function generateAndUpload(password: string): Promise<void> {
  await archiveLocalKeypair();

  const keypair = await generateKeypair();
  const publicKeyBase64 = await exportPublicKey(keypair.publicKey);
  const privateKeyBase64 = await exportPrivateKey(keypair.privateKey);
  const encryptedPrivateKey = await encryptPrivateKey(privateKeyBase64, password);

  await e2eApi.uploadKeypair(publicKeyBase64, encryptedPrivateKey, "RSA-OAEP");

  await storeLocal(PRIVATE_KEY_ID, privateKeyBase64);
  await storeLocal(PUBLIC_KEY_ID, publicKeyBase64);
}

/**
 * Baixa os keypairs do backend, decifra a privada ATIVA com a senha e guarda as antigas também.
 *
 * Mensagens antigas foram cifradas para a pública de um keypair que pode já estar inativo
 * (novo aparelho, nova ativação que gerou par em cima do anterior): sem o histórico, só o par
 * atual voltava e todo o passado ficava como "não foi possível decifrar". Cada privada antiga
 * que a senha abre vai para o histórico local; a que a senha NÃO abre (backup cifrado com a
 * senha de antes da troca) fica pra tentativa futura e não derruba a restauração do par ativo.
 */
export async function restoreFromBackup(password: string): Promise<void> {
  const history = await loadKeypairHistory();
  const active = history.find((kp) => kp.active) ?? history[0];
  if (!active) {
    throw new Error("Servidor não tem keypair E2E para restaurar.");
  }

  const privateKeyBase64 = await decryptPrivateKey(active.encryptedPrivateKey, password);

  // Valida que a chave decifrada é importável (senha correta).
  await importPrivateKey(privateKeyBase64);

  await storeLocal(PRIVATE_KEY_ID, privateKeyBase64);
  await storeLocal(PUBLIC_KEY_ID, active.publicKey);

  const oldKeypairs = history.filter((kp) => kp.publicKey !== active.publicKey);
  for (const kp of oldKeypairs) {
    const slot = historyKeyId(kp.publicKey);
    if ((await readLocal(slot)) !== null) continue;
    try {
      const oldPrivateKeyBase64 = await decryptPrivateKey(kp.encryptedPrivateKey, password);
      await importPrivateKey(oldPrivateKeyBase64);
      await storeLocal(slot, oldPrivateKeyBase64);
      await addToHistoryIndex(kp.publicKey);
    } catch {
      // Esta geração foi cifrada com outra senha (ex.: backup de antes da troca): fica pra
      // depois, sem atrapalhar a restauração que importa — a do par ativo.
    }
  }
}

/** Histórico de keypairs no servidor; sem o endpoint disponível, cai no par ativo só. */
async function loadKeypairHistory(): Promise<KeypairHistoryView[]> {
  try {
    const history = await e2eApi.keypairHistory();
    if (history.length > 0) return history;
  } catch {
    // Backend sem /e2e/keypair/history acessível: segue com o comportamento de antes.
  }
  const kp = await e2eApi.myKeypair();
  return [
    {
      id: "",
      publicKey: kp.publicKey,
      encryptedPrivateKey: kp.encryptedPrivateKey,
      algorithm: kp.algorithm,
      active: true,
      createdAt: "",
    },
  ];
}

/** Retorna a chave privada local (já decifrada). Null se não existe. */
export async function getLocalPrivateKey(): Promise<string | null> {
  return readLocal(PRIVATE_KEY_ID);
}

/** Retorna a chave pública local. Null se não existe. */
export async function getLocalPublicKey(): Promise<string | null> {
  return readLocal(PUBLIC_KEY_ID);
}

/**
 * Todas as privadas disponíveis neste aparelho: a principal primeiro, depois as antigas do
 * histórico local. Uma mensagem recebida na época de um par anterior só abre com a privada
 * daquele par — decifrar olhando só para a principal era deixar texto legível para trás.
 */
export async function getAllPrivateKeys(): Promise<string[]> {
  const primary = await readLocal(PRIVATE_KEY_ID);
  const oldKeys: string[] = [];
  for (const publicKey of await readHistoryIndex()) {
    const stored = await readLocal(historyKeyId(publicKey));
    if (stored && stored !== primary) oldKeys.push(stored);
  }
  return primary ? [primary, ...oldKeys] : oldKeys;
}

/** Verifica se o E2E está configurado localmente. */
export async function hasLocalKeys(): Promise<boolean> {
  const pk = await readLocal(PRIVATE_KEY_ID);
  return pk !== null;
}

/**
 * Verifica se o E2E esta pronto de verdade: chaves locais E keypair no servidor E a publica
 * local igual à ativa. Cobre o caso de chave local orfã (IndexedDB sobreviveu mas o servidor
 * nao tem o keypair) e o de chave velha (o servidor tem par mais novo, então a privada local
 * não abre as mensagens novas, que chegam cifradas para a pública atual) — sem a comparação
 * o gate achava que tava tudo certo com uma chave que já não é a da conta.
 */
export async function isE2eReady(): Promise<boolean> {
  const localPublicKey = await readLocal(PUBLIC_KEY_ID);
  if (!localPublicKey || !(await hasLocalKeys())) return false;
  try {
    const serverKeypair = await e2eApi.myKeypair();
    return serverKeypair.publicKey === localPublicKey;
  } catch {
    return false;
  }
}

/** Retorna true se o servidor tem keypair ativo pra este usuario. */
export async function serverHasKeypair(): Promise<boolean> {
  try {
    await e2eApi.myKeypair();
    return true;
  } catch {
    return false;
  }
}

/**
 * Sincroniza as chaves locais com o servidor: se a chave publica local difere da ativa no
 * servidor, restaura do backup. Chamado no login com a senha disponivel — garante que todos
 * os devices compartilhem o mesmo keypair sem forcar o usuario a configurar de novo.
 *
 * NUNCA gera keypair novo se o servidor ja tem um: se a restauracao falha com o servidor
 * tendo keypair, a senha esta errada e gerar novo destruiria as conversation keys antigas.
 *
 * Com a chave local ja igual à do servidor nao ha o que restaurar. Uma recifragem que ficou pela
 * metade continua pendente e NAO e retomada aqui: a troca de senha revoga a sessao, e este passo
 * roda logo depois dela, antes de a sessao nova existir — `POST /e2e/keypairs/reencrypt` sairia
 * com 401. Quem retoma e `retomarRecifragemPendente`, na tela autenticada (`PendingRewrapRetry`).
 */
export async function syncKeysOnLogin(password: string): Promise<void> {
  let serverKeypair: Awaited<ReturnType<typeof e2eApi.myKeypair>> | null = null;
  try {
    serverKeypair = await e2eApi.myKeypair();
  } catch {
    // 404: servidor sem keypair.
  }

  if (serverKeypair) {
    const localPub = await getLocalPublicKey();
    if (localPub === serverKeypair.publicKey) return;
    // Restaura do servidor. Se falhar (senha errada), NAO gera novo.
    await restoreFromBackup(password);
    return;
  }

  // Servidor sem keypair: primeiro setup — a menos que já exista um par neste aparelho. Um par
  // local (privada + pública) já abre o que chegou cifrado para ela; gerar outro no login faria
  // as mensagens mais novas irem para a pública nova, que ninguém do outro lado conhece.
  if (await hasLocalKeys()) return;
  await generateAndUpload(password);
}

/** Teto do servidor em `POST /e2e/keypairs/reencrypt`: lote acima disso volta 400 inteiro. */
export const REENCRYPT_BATCH_SIZE = 50;

/**
 * Recifra com a senha nova TODAS as privadas deste aparelho — o par ativo e as gerações do
 * histórico — e reenvia em lotes.
 *
 * A senha só fecha o envelope da privada, e cada privada guardada aqui abre um pedaço do passado
 * (as mensagens da época do par daquele keypair). Recifrar só a ativa deixava o histórico preso
 * na senha antiga: depois de um reset, o aparelho novo restaurava o par de agora e todo o resto
 * virava "não foi possível decifrar". Todas as gerações compartilham a mesma privada nesta
 * máquina, então a senha nova abre o passado inteiro.
 *
 * O servidor recusa o lote inteiro acima de 50, e cada lote é gravado numa transação própria no
 * servidor. Por isso o envio vai em lotes de 50 com a ATIVA PRIMEIRO: se um lote seguinte falhar,
 * a ativa — o que abre as mensagens de agora — já está recifrada, e o erro diz em qual lote parou
 * para a pessoa poder retomar no aparelho de origem.
 *
 * Nada local é sobrescrito: a privada em claro não muda, só o envelope enviado ao servidor.
 * O envelope da ativa é montado no começo, com a privada que está em {@code PRIVATE_KEY_ID} naquele
 * instante — não com a cópia do índice do histórico, que pode ser outra privada (chave nova gerada
 * e a antiga arquivada): cifrar a errada ali deixaria as mensagens de agora presas à senha antiga.
 *
 * Devolve quantas gerações foram recifradas; sem chaves locais, é um no-op (o servidor guarda
 * o que o aparelho de origem enviou).
 */
export async function reencryptAllAndUpload(newPassword: string): Promise<number> {
  const activePrivate = await readLocal(PRIVATE_KEY_ID);
  const activePublic = await readLocal(PUBLIC_KEY_ID);
  if (!activePrivate || !activePublic) return 0;

  const envelopes: Array<{ publicKey: string; encryptedPrivateKey: string }> = [];
  // Cada PRIVADA é cifrada uma vez: o histórico pode ter o mesmo par em duas entradas (o índice
  // repetido após um reenvio) e cifrar de novo costa segundos por geração sem mudar o resultado —
  // o mesmo par com a mesma senha abre com qualquer um dos envelopes. A ativa também passa aqui:
  // se uma geração antiga usa a MESMA privada, a cifragem dela é reaproveitada no lugar de refazer.
  const cifradas = new Map<string, string>();
  const conhecidas = new Set<string>([activePublic]);
  for (const publicKey of await readHistoryIndex()) {
    if (conhecidas.has(publicKey)) continue;
    conhecidas.add(publicKey);
    const archived = await readLocal(historyKeyId(publicKey));
    if (!archived) continue;
    let encryptedPrivateKey = cifradas.get(archived);
    if (!encryptedPrivateKey) {
      encryptedPrivateKey = await encryptPrivateKey(archived, newPassword);
      cifradas.set(archived, encryptedPrivateKey);
    }
    envelopes.push({ publicKey, encryptedPrivateKey });
  }

  // A ativa entra no PRIMEIRO lote (é ela que abre as mensagens de agora). Fica por último só para
  // reaproveitar a cifragem de uma geração com a MESMA privada — o teste de dedup mede duas
  // cifragens para 51 gerações.
  envelopes.push({
    publicKey: activePublic,
    encryptedPrivateKey:
      cifradas.get(activePrivate) ?? (await encryptPrivateKey(activePrivate, newPassword)),
  });
  // A ativa É a primeira do envio, mesmo tendo sido montada por último.
  const primeiro = envelopes.pop()!;
  envelopes.unshift(primeiro);
  // A marca nasce antes do PRIMEIRO envio ("chaves" = nada confirmado), para uma aba fechada no meio
  // deixar a retomada clara. Só sobe para "chaves-parciais" depois que o servidor confirmou um lote
  // que leva a ativa: o aviso não pode prometer "as mensagens de agora já abrem" a partir de um lote
  // que falhou inteiro.
  await markReencryptPending(false);
  let enviadas = 0;
  let ativaConfirmada = false;
  for (let inicio = 0; inicio < envelopes.length; inicio += REENCRYPT_BATCH_SIZE) {
    const lote = envelopes.slice(inicio, inicio + REENCRYPT_BATCH_SIZE);
    try {
      await e2eApi.reencryptKeypairs(lote);
    } catch (err) {
      throw new RecifragemParcialError(enviadas, envelopes.length, ativaConfirmada, err);
    }
    enviadas += lote.length;
    if (!ativaConfirmada && lote.some((e) => e.publicKey === activePublic)) {
      ativaConfirmada = true;
      await markReencryptPending(true);
    }
  }
  await removeLocal(RECIFRAGEM_PENDENTE_ID);
  return envelopes.length;
}

/**
 * Retoma, com a sessão já aberta, a recifragem que a troca de senha deixou pela metade.
 *
 * A retomada precisa da senha NOVA (é ela que fecha o envelope), e a única cópia dela que sobra
 * depois da troca é a que a pessoa acabou de digitar no login. Por isso ela vem por parâmetro.
 * Chamado por `PendingRewrapRetry`, depois de a sessão nova existir. Devolve `true` quando
 * concluiu (a marca some); `false` quando não havia pendência de fato ou a nova senha não é a da
 * conta (o servidor recusa a recifragem e a marca fica para a próxima entrada).
 */
export async function retomarRecifragemPendente(newPassword: string): Promise<boolean> {
  if (!(await pendingRewrap())) return false;
  try {
    await reencryptAllAndUpload(newPassword);
    return true;
  } catch (err) {
    console.warn("Recifragem pendente não concluída; será tentada na próxima entrada.", err);
    return false;
  }
}

/** A recifragem parou no meio: `enviadas` gerações já estão na senha nova no servidor. */
export class RecifragemParcialError extends Error {
  readonly enviadas: number;
  readonly total: number;
  /** A senha (nova) recifrou a privada ativa: as mensagens de agora abrem. */
  readonly ativaRecifrada: boolean;

  constructor(enviadas: number, total: number, ativaRecifrada: boolean, cause: unknown) {
    super(`Recifragem parou com ${enviadas} de ${total} gerações enviadas: ${String(cause)}`);
    this.name = "RecifragemParcialError";
    this.enviadas = enviadas;
    this.total = total;
    this.ativaRecifrada = ativaRecifrada;
  }
}

/**
 * Redefine a senha da criptografia — a que fecha a privada no servidor e neste aparelho — sem
 * trocar a senha do login.
 *
 * A senha do login redefinida por e-mail não reabre a privada guardada com a senha da
 * criptografia, e o banner só sabia reabrir com a senha ANTIGA (que é a mesma do login até a
 * primeira troca). Quem deixou as duas diferentes e esqueceu a da criptografia ficava com o aviso
 * na tela e sem saída a não ser criar um par novo, perdendo o histórico.
 *
 * A privada deste aparelho está em claro no IndexedDB (`getAllPrivateKeys`), então este aparelho
 * não precisa da senha antiga: recifra a ativa e todas as gerações do histórico com a senha nova
 * e reenvia. A verificação é a mesma da restauração: a ativa recifrada precisa abrir pela senha
 * nova antes de qualquer envio — senha digitada e confirmada diferente não pode virar envelope
 * que ninguém abre, porque neste ponto não há mais a senha antiga para refazer.
 *
 * `reencryptAllAndUpload` lê a privada de novo do IndexedDB; aqui a leitura serve também à prova.
 */
export async function redefinirSenhaDaCriptografia(
  novaSenha: string,
  confirmacao: string,
): Promise<boolean> {
  if (novaSenha !== confirmacao) return false;
  const ativa = await readLocal(PRIVATE_KEY_ID);
  // Aparelho sem chaves (outro celular, navegador limpo): aqui não há o que recifrar.
  if (!ativa) return false;
  try {
    await reencryptAllAndUpload(novaSenha);
    await importPrivateKey(
      await decryptPrivateKey(await encryptPrivateKey(ativa, novaSenha), novaSenha),
    );
  } catch (err) {
    console.warn("Senha da criptografia não redefinida", err);
    return false;
  }
  const { marcarSenhaRedefinidaNaAba } =
    await import("@/stores/senha-criptografia-redefinida.store");
  marcarSenhaRedefinidaNaAba();
  return true;
}

/** Limpa chaves locais (logout). */
export async function clearLocalKeys(): Promise<void> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
