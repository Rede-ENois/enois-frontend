import { Link } from "@tanstack/react-router";

import { usePreferencesStore } from "@/stores/preferences.store";
import { useWordAnswerStore } from "@/stores/word-answer.store";
import { texts } from "@/texts";
import type { WordRankingAttempts } from "@/types/application/daily-games/word-ranking-attempts";
import type { DesignSystemProviderProps } from "@/types/components/design-system-provider-props";
import { EnoisProvider, type LinkProps, type MessagesOverride } from "@rede-enois/design-system";

import { isOwnMediaUrl, resolveCdnUrl, withImageKitOriginal } from "@/lib/api/media";
import { clearFeedScroll } from "@/lib/feed-scroll-restoration";
import { appPathOf } from "@/lib/link-preview/paths";
import { mensagensDaCasca } from "@/lib/wrapped/casca";

import { WordRankingDetail } from "@/components/design-system/word-ranking-detail";

/**
 * Mensagens do design system que o app troca por texto próprio. O provedor funde por componente:
 * cada chave aqui substitui só aquela linha do pacote, o resto continua no padrão.
 */
export function mensagensDoDesignSystem(lostWordAnswer?: string | null): MessagesOverride {
  return {
    wrapped: mensagensDaCasca(),
    // A Palavra do dia já devolve a resposta quando termina em derrota e o selo de aposta dobrada
    // no ranking; o pacote publicado ainda não tem esses campos na view. O provedor usa o gancho
    // de mensagens do próprio jogo para mostrar a palavra certa e o selo dourado sem nova versão.
    dailyWord: {
      ...(lostWordAnswer ? { lost: `Não foi dessa vez. A palavra era ${lostWordAnswer}.` } : {}),
      rankingDetail: ((attempts: number | WordRankingAttempts) =>
        typeof attempts === "number" ? (
          `${attempts} tentativa${attempts === 1 ? "" : "s"}`
        ) : (
          <WordRankingDetail attempts={attempts} />
        )) as unknown as (attempts: number) => string,
    },
    reportDialog: { reasons: { WRONG_CATEGORY: "Não concordo com a categoria do post" } },
    // O 3D do cartão de perfil vem desligado para todo mundo; o texto padrão do pacote
    // ("Desligue se preferir...") partia do contrário.
    healthyUsageDialog: {
      cardTiltDescription: texts.profile.cardTilt.description,
    },
    // O item do menu da conta abre a visão geral da central de configurações: o rótulo diz
    // "Configurações", não "Conta e segurança", para não sugerir que só há conta ali.
    accountMenu: { account: texts.settings.title },
    // O menu "Editar perfil" é o mapa da personalização: os rótulos dizem onde cada coisa
    // aparece (só para quem visita ou só neste aparelho) e não repetem "Cores da interface"
    // para o que, na prática, é tema do app + cores + efeito 3D.
    profileEditMenu: {
      infoHint: texts.profile.editMenu.infoHint,
      lookHint: texts.profile.editMenu.lookHint,
      appearance: texts.profile.editMenu.appearance,
      appearanceHint: texts.profile.editMenu.appearanceHint,
    },
    // A "Aparência" do aparelho também guarda o efeito 3D do cartão.
    appearanceDialog: { description: texts.appearance.description },
    // Navegação do painel de moderação: os textos dizem o que cada área é (o grupo de
    // administração só existe para admin) e a busca lembra que recorta áreas, não denúncias.
    moderatorWorkspace: {
      navigation: texts.moderator.workspaceNavigation,
      destination: texts.moderator.workspaceDestination,
      search: texts.moderator.workspaceSearch,
      searchPlaceholder: texts.moderator.workspaceSearchPlaceholder,
      results: texts.moderator.workspaceResults,
      noDestinations: texts.moderator.workspaceNoDestinations,
      clear: texts.moderator.workspaceClear,
      chooseDestination: texts.moderator.workspaceChooseDestination,
    },
    supportTicketsSection: {
      categories: {
        BUG: "Problema (bug)",
        ACCOUNT: "Conta e acesso",
        CONTENT: "Conteúdo e denúncia",
        IDEA: "Ideia ou sugestão",
        API_ACCESS: "Acesso à API de produção",
        BOOSTER: "Booster (Pix)",
        SPARKS: "Faíscas (Pix)",
        DONATION: "Doação (Pix)",
        OTHER: "Outro",
      },
    },
    // A fila de denúncias usa o texto do painel de moderador (que diz o que punir e descartar
    // fazem de fato no Énóis), não o genérico do pacote.
    reportsSection: {
      title: texts.moderator.reports.title,
      description: texts.moderator.reports.description,
      empty: texts.moderator.reports.empty,
      error: texts.moderator.reports.loadError,
      retry: texts.moderator.retry,
      loading: texts.moderator.reports.loading,
      filterReason: texts.moderator.reports.filterReason,
      filterTarget: texts.moderator.reports.filterTarget,
      allReasons: texts.moderator.reports.allReasons,
      allTargets: texts.moderator.reports.allTargets,
      search: texts.moderator.reports.search,
      searchPlaceholder: texts.moderator.reports.searchPlaceholder,
      clearFilters: texts.moderator.reports.clearFilters,
      noFiltered: texts.moderator.reports.noFiltered,
      noFilteredHint: texts.moderator.reports.noFilteredHint,
      count: texts.moderator.reports.count,
    },
    // O cartão do design system não desenha "Punir agora": o backend registra o motivo da
    // denúncia, não um texto digitado, então o botão e a confirmação moram no container do app
    // (admin-report-actions) com o texto verdadeiro. Aqui ficam só os rótulos que o cartão usa.
    reportCard: {
      noContent: texts.moderator.reports.noContent,
      reasons: texts.moderator.reports.reasons,
      targets: texts.moderator.reports.targets,
      openReview: texts.moderator.reports.openReview,
      adminTitle: texts.moderator.reports.adminActions,
      adminHint: texts.moderator.reports.adminHint,
      penalizeError: texts.moderator.reports.actionError,
    },
  };
}

/** Design system links navigate through the router; anything outside the app stays a plain anchor. */
function RouterLink({ href, onClick, ...props }: LinkProps) {
  if (!href.startsWith("/")) return <a href={href} onClick={onClick} {...props} />;

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    // Já está na rota: o router não navega, então faz scroll pro topo manualmente.
    // Limpa o scroll restoration do feed para o effect não restaurar a posição antiga.
    // startsWith cobre trailing slash de proxies. requestAnimationFrame garante que o
    // scroll roda depois do router processar o clique.
    const [path] = href.split("?");
    if (typeof window !== "undefined" && window.location.pathname.startsWith(path)) {
      clearFeedScroll();
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    }
  };

  // The router takes the query string apart from the path ("/entrar?tab=login").
  const [to, query] = href.split("?");
  if (query)
    return (
      <Link
        to={to}
        search={Object.fromEntries(new URLSearchParams(query))}
        onClick={handleClick}
        {...props}
      />
    );
  return <Link to={href} onClick={handleClick} {...props} />;
}

/** Plugs the app's router and media CDN into the design system components. */
export function DesignSystemProvider({ children, resolveMediaUrl }: DesignSystemProviderProps) {
  // Preferência salva neste dispositivo: com ela ligada, mídia sensível nasce revelada em
  // tudo que é desenhado pelo design system (feed, perfil, colagem).
  const revealSensitiveMedia = usePreferencesStore((state) => state.revealSensitiveMedia);
  const lostWordAnswer = useWordAnswerStore((state) => state.answer);
  return (
    <EnoisProvider
      messages={mensagensDoDesignSystem(lostWordAnswer)}
      Link={RouterLink}
      resolveMediaUrl={resolveMediaUrl ?? resolveCdnUrl}
      resolveMediaOriginalUrl={withImageKitOriginal}
      isOwnMediaUrl={isOwnMediaUrl}
      appPathOf={appPathOf}
      revealSensitiveMedia={revealSensitiveMedia}
    >
      {children}
    </EnoisProvider>
  );
}
