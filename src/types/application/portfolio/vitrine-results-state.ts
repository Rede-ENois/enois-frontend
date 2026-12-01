import type { PortfolioShowcaseSummary } from "./portfolio-showcase-summary";

/**
 * O estado da lista de vitrines em `/vitrines`: carregando, falhou (com o tentar de novo da
 * leitura certa), vazia (com o motivo) ou pronta com o que a busca deixou passar.
 */
export type VitrineResultsState =
  | { kind: "loading" }
  | { kind: "error"; onRetry: () => void }
  | { kind: "empty"; searched: boolean }
  | { kind: "ready"; showcases: PortfolioShowcaseSummary[] };
