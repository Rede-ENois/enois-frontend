import type { PortfolioShowcaseSummary } from "@/types/application/portfolio/portfolio-showcase-summary";

import { headlineOf } from "./portfolio-teaser";

/**
 * Tira os acentos e os sinais de caixa para comparar como as pessoas digitam ("Ceramica" acha
 * "Cerâmica", "BIA" acha "Bia").
 */
export function normalizeTerm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * O que a busca lê de uma vitrine. Os dois candidatos — o resumo do catálogo e o card da própria —
 * têm esses campos; exigir o `version` do resumo deixaria o card de fora por engano.
 */
export type VitrineBuscavel = Pick<PortfolioShowcaseSummary, "username" | "name" | "title">;

/**
 * Uma vitrine bate com o termo quando ele aparece no título da página publicada ou no nome de quem
 * publicou. O título chega como texto do servidor, sem limite: passa pela mesma leitura do card,
 * então "ceramica" acha a vitrine mesmo com entidades ou tags no título.
 */
export function vitrineMatches(showcase: VitrineBuscavel, term: string): boolean {
  const wanted = normalizeTerm(term);
  if (!wanted) return true;
  const title = showcase.title ? headlineOf(showcase.title, 400) : null;
  return [title, showcase.name, showcase.username]
    .filter((value): value is string => Boolean(value))
    .some((value) => normalizeTerm(value).includes(wanted));
}

/** As vitrines que batem com a busca, na mesma ordem em que vieram do servidor. */
export function filterVitrines<T extends VitrineBuscavel>(
  showcases: readonly T[],
  term: string,
): T[] {
  return showcases.filter((showcase) => vitrineMatches(showcase, term));
}
