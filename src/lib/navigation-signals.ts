import { useQuery } from "@tanstack/react-query";

import type { NotificationModule } from "@/types/application/notification/notification-module";
import type { UnreadSummary } from "@/types/application/notification/unread-summary";
import type { NavigationCounts } from "@/types/navigation/navigation-counts";
import type { InterfaceContext } from "@rede-enois/design-system/domain";
import type { SignalData } from "@rede-enois/design-system/ui";

import { messagesApi } from "@/lib/api/messages";
import { notificationsApi } from "@/lib/api/notifications";
import { useInterfaceContext } from "@/lib/interface-context";
import { useInboxPollInterval } from "@/lib/message-stream";
import { networkQueries } from "@/lib/query-options/network";
import { useIsAuthenticated } from "@/lib/use-auth";
import { useDisabledModules } from "@/lib/use-personalization";

/** Areas whose news lights the Explore entry (their rooms live there, not in the menu). */
export const EXPLORE_MODULES: NotificationModule[] = ["COMMUNITY_GAMES", "DAILY_GAMES"];

/**
 * Chave do resumo de não lidos. O menu (por aqui) e a lista de grupos (#1232) leem a mesma
 * consulta, então a lista dos avisos vale para os dois de uma vez.
 */
export function summaryQueryKey(context: InterfaceContext) {
  return ["notifications", "summary", context] as const;
}

/** What lights each signal, already counted. Pure, so the mapping is tested without React. */
/** The signal of one destination: messages balloon, requests pill, a news dot, or nothing. */
export function signalFor(
  target: { href: string; notifies?: NotificationModule | NotificationModule[] },
  counts: NavigationCounts,
): SignalData | null {
  if (target.href === "/mensagens") {
    return counts.unreadMessages > 0 ? { kind: "messages", count: counts.unreadMessages } : null;
  }
  if (target.href === "/rede") {
    return counts.pendingRequests > 0 ? { kind: "count", count: counts.pendingRequests } : null;
  }
  if (target.href === "/notificacoes") {
    // The summary already leaves out messages and connection requests (their own signals); what is
    // left is what the notices panel lists, minus the modules turned off there too.
    const summary = counts.summary;
    const hidden = [...counts.disabledModules].reduce(
      (sum, module) => sum + (summary?.byModule[module as NotificationModule] ?? 0),
      0,
    );
    const notices = (summary?.total ?? 0) - hidden;
    return notices > 0 ? { kind: "count", count: notices } : null;
  }
  // An event happening today is the one time-bound signal: it wins over the news dot.
  if (target.href === "/eventos" && (counts.summary?.eventsToday ?? 0) > 0) {
    return { kind: "today" };
  }
  if (
    target.href === "/comunidades" &&
    Object.values(counts.summary?.byCommunity ?? {}).some((count) => count > 0)
  ) {
    return { kind: "new" };
  }
  // Grupos: a bolinha acende com qualquer grupo com aviso, e a lista diz qual (#1232).
  if (
    target.href === "/grupos" &&
    Object.values(counts.summary?.byGroup ?? {}).some((count) => count > 0)
  ) {
    return { kind: "new" };
  }
  const modules =
    target.href === "/explorar"
      ? EXPLORE_MODULES
      : Array.isArray(target.notifies)
        ? target.notifies
        : target.notifies
          ? [target.notifies]
          : [];
  return modules.some((module) => (counts.summary?.byModule[module] ?? 0) > 0)
    ? { kind: "new" }
    : null;
}

/**
 * One source for every signal on the menu, the dock and Explore: the unread notifications summary
 * (cleared by reading, the same state the bell shows), the unread messages counter shared with the
 * chat dock, and the pending connection requests shared with /rede.
 */
export function useNavigationCounts(): NavigationCounts {
  const authenticated = useIsAuthenticated();
  const context = useInterfaceContext();
  const disabledModules = useDisabledModules();

  // Com o stream conectado, o aviso chega por evento e a sincronia já busca o resumo; o polling
  // de dois em dois minutos era uma consulta a mais por aba aberta, para a mesma informação.
  const summaryPollMs = useInboxPollInterval(120_000, false);
  const { data: summary } = useQuery({
    // Under ["notifications"]: reading one (or all) invalidates the summary with the list.
    queryKey: summaryQueryKey(context),
    queryFn: () => notificationsApi.unreadSummary(context),
    enabled: authenticated,
    staleTime: 30_000,
    refetchInterval: summaryPollMs,
  });
  const { data: messages } = useQuery({
    queryKey: ["conversations", "unread-count", context],
    queryFn: () => messagesApi.unreadCount(context),
    enabled: authenticated,
  });
  const { data: requests } = useQuery({
    ...networkQueries.requests(50),
    enabled: authenticated && context === "SOCIAL",
    staleTime: 60_000,
  });

  return {
    summary,
    disabledModules,
    unreadMessages: messages?.count ?? 0,
    pendingRequests: (requests?.items ?? []).filter(
      (request) => request.status === "PENDING" && request.direction === "INCOMING" && request.peer,
    ).length,
  };
}
