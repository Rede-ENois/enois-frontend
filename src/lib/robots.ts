/**
 * O robots.txt do site.
 *
 * O que o Google precisa saber para chegar ao conteúdo e o que não vale a pena rastrear:
 *
 * - Tudo aberto por padrão: o site vive de posts públicos, vagas, blogs e perfis. Bloquear
 *   `/post/` ou `/perfil/` mataria a descoberta, que é o ponto.
 * - Fora ficam as telas que pedem sessão (o robô só veria o login) e as ações: endereços com
 *   segredo (`/auth/`), telas de conta e painéis. O `noindex` das próprias rotas é a segunda porta,
 *   para o caso de um robô chegar por link externo.
 * - Os rastreadores sociais (WhatsApp, Telegram, X, LinkedIn) ganham a mesma liberdade — é o que
 *   deixa a miniatura do link sair com imagem. Nenhum deles é barrado; a entrada explícita só
 *   documenta que foram considerados.
 * - O `Sitemap:` aponta para o endereço absoluto e https do site (não o `Host` da requisição, que
 *   atrás do proxy saía `http://` e o Google tratava como outro site).
 */
export const ROBOTS_DISALLOWED_PATHS = [
  "/auth/",
  "/admin",
  "/entrar",
  "/boas-vindas",
  "/feed",
  "/call/",
  "/rede",
  "/salvos",
  "/mensagens",
  "/suporte",
  "/bloqueados",
  "/silenciados",
  "/seguranca",
  "/conta",
  "/configuracoes",
  "/denuncias",
  "/penalidades",
  "/notificacoes",
  "/moderador",
  "/moderacao",
  "/explorar",
  "/wrapped",
  "/colagem",
  "/par-de-estudo",
  "/figurinhas",
  "/agenda",
  "/roleplay",
  "/vagas/minhas",
  // Candidaturas de uma vaga (`/vagas/{id}/candidaturas`) pedem sessão; a vaga em si é pública.
  "/vagas/*/candidaturas",
] as const;

export const SOCIAL_CRAWLERS = ["WhatsApp", "TelegramBot", "Twitterbot", "LinkedInBot"] as const;

export function buildRobotsTxt(input: { siteUrl: string }): string {
  const siteUrl = input.siteUrl.replace(/\/+$/, "");
  const disallow = ROBOTS_DISALLOWED_PATHS.map((path) => `Disallow: ${path}`).join("\n");
  const social = SOCIAL_CRAWLERS.map((agent) => `User-agent: ${agent}\nAllow: /`).join("\n\n");
  return [
    "User-agent: *",
    "Allow: /",
    disallow,
    "",
    social,
    "",
    `Sitemap: ${siteUrl}/sitemap.xml`,
    "",
  ].join("\n");
}
