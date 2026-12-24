import type { PortfolioShowcaseSummary } from "./portfolio-showcase-summary";

/**
 * O que a busca do diretório lê de uma vitrine. Os dois candidatos — o resumo do catálogo e o card
 * da própria vitrine — têm esses campos; exigir o `version` do resumo deixaria o card de fora.
 */
export type VitrineBuscavel = Pick<PortfolioShowcaseSummary, "username" | "name" | "title">;
