import { redirect } from "@tanstack/react-router";

import { hasSessionFlag } from "./session";

/**
 * Rotas que exigem sessao. Precisa espelhar o `beforeLoad: requireAuth` declarado nas rotas:
 * o guard de rota roda no SSR, onde nao existe localStorage, entao quem abre uma URL protegida
 * direto (deep link / aba restaurada) precisa ser barrado no cliente — ver o guard em __root.tsx.
 *
 * Ficam de fora, de proposito: `/perfil/$username` e `/post/$postId` (destino de link compartilhado),
 * `/vagas` — a API de vagas e publica, entao listar e abrir uma vaga nao pode exigir sessao — e
 * `/comunidades` (listar e abrir comunidade e publico: o feed, os membros e o post fixado respondem
 * para visitante; as acoes de escrever continuam exigindo conta no proprio clique).
 * Sem isso, quem estava com a sessao vencida era jogado no login ao tentar abrir a propria vaga.
 * As telas do dono (`/vagas/minhas`, `/vagas/$jobId/candidaturas`) continuam exigindo sessao pelo
 * `beforeLoad` da propria rota. Perfil e publicacao sao conteudo publico — quem recebe o link precisa abrir
 * como visitante. As acoes que exigem conta (conectar, mensagem, reagir, comentar) ja passam por
 * `requireAuth()` e mandam para o login.
 */
const PROTECTED_ROUTES = [
  // "/jogos-diarios" saiu de proposito: a rota virou um redirecionamento para a categoria
  // diaria dentro de /games, e o proprio painel e que pede a conta.
  "/feed",
  // Palavras tem tela própria e exige sessão (a API do desafio responde 401 sem conta).
  "/palavras",
  // Taverna, Mina e Crônicas guardam o estado na conta: sem sessão a API responde 401.
  "/experiencias/taverna",
  "/experiencias/mina",
  "/experiencias/cronicas",
  "/experiencias/fortaleza",
  // O editor de post só existe para quem tem blog: `/blog/$username` continua pública.
  "/blog/post",
  // Link de chamada: a sala só abre para quem entra identificado.
  "/call",
  // A vitrine e a inscrição no Banco de Talentos pedem conta dos dois lados.
  "/bancos-de-talentos",
  "/boas-vindas",
  "/rede",
  "/salvos",
  "/mensagens",
  "/suporte",
  "/bloqueados",
  // Silenciados e a lista irmã dos bloqueados: nasce no menu do usuário e exige a mesma conta.
  "/silenciados",
  "/seguranca",
  "/conta",
  "/configuracoes",
  // Denúncias, penalidades e supervisão parental abrem do hub de conta/admin: sem sessão vão
  // para o login em vez de mostrar a tela de quem está logado.
  "/denuncias",
  "/penalidades",
  // `/responsavel` fica de fora: o convite chega por e-mail com `?token=` e a tela já mostra o
  // próprio estado de "entre para aceitar" (guarda o token em sessionStorage para retomar).
  "/notificacoes",
  // Painéis do time: a API recusa (401/403) quem não tem papel; o deep link pede a conta antes.
  "/moderador",
  "/moderacao",
  "/admin",
  "/explorar",
  "/wrapped",
  // A Colagem pede sessão na leitura (espaço de convivência): deep link também cai no login.
  "/colagem",
  "/par-de-estudo",
  // O catálogo de figurinhas da comunidade é para quem entrou: `GET /figurinhas` responde 401 sem
  // sessão, então a visita vai para o login em vez de ver um erro de carregamento.
  "/figurinhas",
  // A agenda é do dono: a API exige sessão e responde 401 sem ela, então o deep link também.
  "/agenda",
  // A lista de campanhas é pública; a campanha em si mostra o recorte do participante e as
  // ações (entrar, ficha, mesa) pedem conta — o deep link da notificação já cai logado.
  "/roleplay",
];

export function hasSession(): boolean {
  if (typeof window === "undefined") return true;
  return hasSessionFlag();
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/**
 * A home e a landing de visitante: com sessao, o destino e o feed. O `beforeLoad` da rota ja diz
 * isso, mas ele nao roda quando o SSR entrega um deep link (fechar a aba e reabrir o site cai
 * aqui), e a landing ficava com a casca de visitante para quem estava logado — junto com o dock de
 * mensagens. O destino de um push pendente na query manda mais que a home.
 */
export function shouldLeaveLanding(
  pathname: string,
  authenticated: boolean,
  hasPushTarget: boolean,
): boolean {
  return pathname === "/" && authenticated && !hasPushTarget;
}

/**
 * A tela de entrar (aba de cadastro/login) não faz sentido para quem já tem sessão: quem abre
 * `/entrar` logado (link velho, aba restaurada, "criar conta" num aparelho que já está dentro)
 * cai no feed. O aviso de troca de senha (`?aviso=`) e o de sessão encerrada (`?sessao=`) chegam
 * só para quem está fora — não há sessão para "pular" nesses casos, mas a regra os deixa passar
 * de propósito: são mensagens que a tela precisa mostrar.
 */
export function shouldLeaveAuth(
  pathname: string,
  authenticated: boolean,
  search: { sessao?: string; aviso?: string } | undefined,
): boolean {
  if (pathname !== "/entrar" || !authenticated) return false;
  return !search?.sessao && !search?.aviso;
}

/** Usado no `beforeLoad` das rotas: redireciona para o login quando nao ha sessao no cliente. */
export function requireAuth() {
  if (typeof window === "undefined") return;
  if (!hasSessionFlag()) {
    throw redirect({ to: "/entrar", search: { tab: "login" } });
  }
}
