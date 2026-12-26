/**
 * Espelho do servidor de reunião no Vercel.
 *
 * O servidor principal (`meet.enois.ia.br`) às vezes demora ou não responde. Quando ele passa de
 * `CALL_FALLBACK_AFTER_MS` para responder, a sala abre no espelho `meet-epapo.vercel.app` com os
 * mesmos dados da credencial: mesma sala, mesmo `jwt`, mesmo `#config.*`. Muda só o endereço.
 *
 * A sondagem usa `HEAD` no `/healthz` de cada origem, com `no-cors`: o espelho no Vercel não manda
 * CORS em `/healthz`, então `fetch` normal não leria a resposta; `no-cors` resolve com uma resposta
 * opaca assim que o servidor responde, que é tudo o que importa aqui (respondeu ou não em até
 * 3 segundos). A credencial `VITE_CALLS_ORIGINS`, se existir, continua mandando: sem o espelho na
 * lista, nada muda.
 */
import { callEmbedUrl } from "@/types/application/call/call-embed-url";
import type { CallJoin } from "@/types/application/call/call-join";

import {
  CALL_FALLBACK_AFTER_MS,
  FALLBACK_CALL_ORIGIN,
  PRIMARY_CALL_ORIGIN,
  trustedCallOrigins,
} from "@/lib/calls/call-origins";

function probe(url: string, timeoutMs: number): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, {
    method: "HEAD",
    cache: "no-store",
    mode: "no-cors",
    signal: controller.signal,
  })
    .then(() => true)
    .catch(() => false)
    .finally(() => clearTimeout(timer));
}

/**
 * Endereço do iframe da sala, trocando para o espelho quando o servidor principal não responde em
 * até `CALL_FALLBACK_AFTER_MS`.
 *
 * - O servidor principal respondeu: a URL é a de sempre.
 * - O servidor principal estourou o tempo ou falhou, e o espelho está na lista de origens: a URL
 *   é a mesma sala no espelho (mesmo caminho, `jwt` e `#config.*`).
 * - A credencial aponta para outro servidor: nada muda, e um host fora da lista continua recusado.
 */
export async function callEmbedUrlWithFallback(
  join: CallJoin,
  timeoutMs = CALL_FALLBACK_AFTER_MS,
): Promise<string> {
  const url = callEmbedUrl(join);
  const origins = trustedCallOrigins();
  const primaryOrigin = new URL(url).origin;
  if (primaryOrigin !== PRIMARY_CALL_ORIGIN || !origins.includes(FALLBACK_CALL_ORIGIN)) {
    return url;
  }
  const ok = await probe(`${primaryOrigin}/healthz`, timeoutMs);
  if (ok) return url;
  // Só o endereço muda: o caminho, a query e a barra saem idênticos aos do principal.
  return `${FALLBACK_CALL_ORIGIN}${url.slice(primaryOrigin.length)}`;
}
