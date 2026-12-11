import { REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import { PURPLE_HEART_REACTION } from "@/types/application/reaction/any-reaction-type";
import { REACTION_TYPES } from "@/types/application/reaction/reaction-type";
import type { GradeDoHistorico } from "@/types/lib/reactions/grade-do-historico";

/** Quantas reações cabem na fileira do seletor compacto, fora o botão "+". */
export const FAVORITAS_MAX = 5;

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

/**
 * A reação que acabou de ser usada vai para a frente da fileira; a que já estava lá sobe para a
 * frente também (ela é a última usada). O que passa de `FAVORITAS_MAX` sai pelo fim.
 */
export function usarReacao(ultimas: readonly string[], tipo: string): string[] {
  // O que não é reação do site (arquivo antigo) não ocupa casa no histórico.
  return [tipo, ...anterioresDaFileira(ultimas, tipo)].slice(0, FAVORITAS_MAX);
}

/** O histórico por baixo da reação tocada: o de antes sem ela e sem o que não é reação do site. */
export function anterioresDaFileira(ultimas: readonly string[], tipo: string): string[] {
  return ultimas.filter((item) => item !== tipo && REACOES_OFICIAIS.has(item));
}

/** Uma reação que o seletor desenha (o compacto desenha as cinco primeiras, o "+" todas). */
export function ehTipoDeReacao(valor: unknown): valor is string {
  return typeof valor === "string" && Object.hasOwn(REACTION_PICKER_EMOJIS, valor);
}

/**
 * As casas do compacto, na ordem do design system: ele desenha as cinco primeiras e o "+".
 *
 * O reduzido desenha essas cinco, mas a escolha feita no "+" também é uso: todas as reações do
 * seletor entram no histórico, e o reduzido fica com as casas dele (a do "+" espera a próxima vez
 * que o "+" abrir). As casas são lidas na hora (`casasDoCompacto`), não na importação: um
 * teste que isola o store com um simulacro do design system não deve derrubar quem lê o módulo.
 */
export function casasDoCompacto(): string[] {
  return Object.keys(REACTION_PICKER_EMOJIS).slice(0, FAVORITAS_MAX);
}

/**
 * A fileira que o compacto mostra: as últimas usadas que o seletor ainda tem, na ordem delas. Sem
 * nenhuma, a fileira é vazia — e o compacto fica como o design system desenha (nada é escondido).
 */
export function fileiraDasUltimas(ultimas: readonly string[]): string[] {
  const somentesCasas = ultimas.filter((tipo) => casasDoCompacto().includes(tipo));
  return somentesCasas.filter((tipo, i) => somentesCasas.indexOf(tipo) === i);
}

/**
 * A fileira do compacto na grade: as últimas usadas dessa casa (o histórico dela), o que foi tocado
 * nela e o design system na ordem dele, até cinco.
 *
 * Cada casa guarda o próprio histórico: a reação tocada no post não é a tocada na mensagem. O que
 * ficou faltando são as casas do design system — `tocar` diz aquela que não cai bem para a pessoa
 * tocar de novo, e que deve voltar na frente das que nunca foram tocadas.
 */
export function fileiraDoCompacto(
  grade: GradeDoHistorico | undefined,
  casas: readonly string[] = casasDoCompacto(),
): string[] {
  const ultimas = fileiraDasUltimas(grade?.ultimas ?? []);
  const toques = grade?.toques;
  const usadas = new Set(ultimas);
  const complemento = [...new Set(casas)].filter((tipo) => !usadas.has(tipo));
  // O que a pessoa tocou no compacto vem antes das casas que nunca foram tocadas.
  const porRecencia = [...complemento].sort((a, b) => (toques?.[b] ?? 0) - (toques?.[a] ?? 0));
  const tocadas = porRecencia.filter((tipo) => (toques?.[tipo] ?? 0) > 0);
  const intocadas = complemento.filter((tipo) => (toques?.[tipo] ?? 0) === 0);
  return [...ultimas, ...tocadas, ...intocadas].slice(0, FAVORITAS_MAX);
}
