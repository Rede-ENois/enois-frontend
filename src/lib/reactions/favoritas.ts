import { PURPLE_HEART_REACTION } from "@/types/application/reaction/any-reaction-type";
import { REACTION_TYPES } from "@/types/application/reaction/reaction-type";

/** Quantas reações cabem na fileira do seletor compacto, fora o botão "+". */
export const FAVORITAS_MAX = 5;

/** O padrão de quem nunca reagiu: as duas primeiras do seletor (joinha e coração roxo). */
export const FAVORITAS_PADRAO: readonly string[] = ["LIKE", PURPLE_HEART_REACTION];

/** Toda reação oficial, com o coração roxo: o que o seletor e as pílulas podem desenhar. */
const REACOES_OFICIAIS: ReadonlySet<string> = new Set<string>([
  ...REACTION_TYPES,
  PURPLE_HEART_REACTION,
]);

/**
 * A reação de um texto solto, quando é o código dela de algum jeito: `HEART_PURPLE`, o código como
 * se escreve no texto (`:enois_heart_purple:`) e o arquivo da figurinha
 * (`/emojis/enois/heart_purple.svg` — o que a lista de quem reagiu e as views do design system às
 * vezes desenham no lugar da figura, e o que o texto publicado guarda). Serve para não desenhar
 * nada disso como texto.
 */
export function reacaoDoCodigo(valor: string | null | undefined): string | null {
  const codigo = (valor ?? "").trim();
  if (!codigo) return null;
  // `:enois_like:` é o mesmo código que `LIKE`; `:enois_heart_purple:` não perde o "heart".
  const estiloTexto = /^:enois_([a-z0-9_]+):$/i.exec(codigo);
  // O arquivo do pacote: `heart_purple.svg` é a figura do `HEART_PURPLE`.
  const arquivo = /^(?:\/[a-z0-9_]+)*\/emojis\/enois\/([a-z0-9_]+)\.[a-z]+$/i.exec(codigo);
  const maiusculo = (estiloTexto?.[1] ?? arquivo?.[1] ?? codigo).toUpperCase();
  return REACOES_OFICIAIS.has(maiusculo) ? maiusculo : null;
}

/** Um código de reação: o `ReactionType` ou `HEART_PURPLE`. Nada além disso entra na fileira. */
export function ehTipoDeReacao(valor: unknown): valor is string {
  return typeof valor === "string" && /^[A-Z][A-Z0-9_]{0,39}$/.test(valor);
}

/**
 * A reação que acabou de ser usada vai para a frente da fileira; a que já estava lá sobe para a
 * frente também (ela é a última usada). O que passa de `FAVORITAS_MAX` sai pelo fim.
 */
export function usarReacao(ultimas: readonly string[], tipo: string): string[] {
  return [tipo, ...ultimas.filter((item) => item !== tipo)].slice(0, FAVORITAS_MAX);
}

/**
 * A fileira que o compacto mostra: as últimas usadas que o seletor ainda tem, na ordem delas. Sem
 * nenhuma, o padrão (as duas primeiras do seletor).
 */
export function fileiraDasUltimas(
  ultimas: readonly string[],
  elegiveis: readonly string[],
): string[] {
  const fileira = ultimas.filter(
    (tipo, i) => elegiveis.includes(tipo) && ultimas.indexOf(tipo) === i,
  );
  return fileira.length > 0 ? fileira.slice(0, FAVORITAS_MAX) : [...FAVORITAS_PADRAO];
}
