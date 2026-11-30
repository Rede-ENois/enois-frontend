/**
 * Teto do conteúdo de um post de blog (HTML ou markdown) e do tema do cantinho, em caracteres.
 *
 * Mesmo número do post de página e da página do portfólio — um teto só para "conteúdo colado" —,
 * espelhado no backend (`SafeHtml.MAX_BLOG_HTML`), que é quem recusa de verdade.
 */
export const BLOG_CONTENT_MAX_LENGTH = 200_000;
