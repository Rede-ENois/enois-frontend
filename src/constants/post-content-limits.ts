import type { PostView } from "@/types/application/feed/post-view";

/**
 * Quanto texto cada tipo de post aceita.
 *
 * Espelha o backend (`PostContentLimits`): o campo mostra exatamente o número que o servidor
 * aceita — se aqui dissesse 1200 e o servidor recusasse, a pessoa descobriria o limite depois de
 * escrever.
 *
 * O limite é por tipo porque o tipo é o formato da conversa, e cada formato tem a sua medida:
 * artefato (passo a passo, código) é texto de leitura; texto com peso (reclamação, projeto,
 * notícia, dúvida) precisa de contexto; vitrine aponta para o detalhe; tom é um argumento;
 * formato curto é recado. Nenhum número desceu do que existia.
 */
const LIMITS: Record<PostView["type"], number> = {
  // Formato curto: a leveza é o ponto.
  DIVERTIDO: 400,
  MOMENT: 500,
  // Instante: efêmero de 1h — mesma leveza do Momento (PostContentLimits.INSTANTE).
  INSTANTE: 500,
  // Enquete: o título da enquete (as alternativas têm limite próprio: 120 cada).
  POLL: 400,
  // Tom: um argumento ou uma avaliação.
  REVIEW: 2000,
  INSIGHT: 2000,
  // Vitrine: o anúncio aponta para o detalhe (arquivo, site).
  OPPORTUNITY: 3000,
  // Texto com peso: contexto de verdade.
  QUESTION: 5000,
  COMPLAINT: 5000,
  PROJECT: 5000,
  NEWS: 5000,
  // Conteúdo profissional: mesmo teto do backend (PostContentLimits.BUSINESS).
  BUSINESS: 5000,
  // Artefato: passo a passo, código, log.
  TUTORIAL: 10000,
  // O texto do artigo acompanha o corpo dele (10.000) e a medida do artefato.
  ARTICLE: 10000,
  // A página: o texto acompanha o artefato; o HTML da página tem teto próprio (200.000).
  PAGE: 10000,
  // Ponteiro de um post de blog (o conteúdo mora no blog): o recado é curto.
  BLOG: 1200,
  // Vitrine: o texto do post é o recado; a página mora no portfólio.
  PORTFOLIO: 1200,
};

/** Longest new comment, as the backend accepts it (`PostInteractionService`: 800). */
export const COMMENT_MAX_LENGTH = 800;

/** The counter shows from here on: a quiet field until the limit is near. */
export const COMMENT_COUNTER_FROM = COMMENT_MAX_LENGTH - 100;

export function postContentLimit(type: PostView["type"]): number {
  return LIMITS[type] ?? 1200;
}
