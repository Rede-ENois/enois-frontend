import type { ModeratorTabId } from "@/types/routes/moderador/moderator-tab-id";
import type { PanelTabSearch } from "@/types/routes/moderador/panel-tab-search";

import { PANEL_TABS, resolveActiveTab } from "./panel-groups";

/**
 * A leitura da aba guardada na URL (`/moderador?tab=identityRelease`).
 *
 * <p>Antes a aba só existia em `useState`: atualizar a página, copiar o link do navegador ou
 * abrir o atalho de uma seção do painel sempre voltava para "Denúncias". A URL passa a carregar
 * a aba, e um `tab` desconhecido (link velho, aba que só o admin vê) cai na resolução normal:
 * `resolveActiveTab` devolve a primeira aba que a pessoa pode ver.</p>
 */
export function parsePanelTab(raw: unknown): PanelTabSearch {
  if (typeof raw !== "string") return {};
  // A comparação passa pelo conjunto de ids para o tipo não virar `as ModeratorTabId` — o
  // valor continua sendo string vinda da URL.
  const tab = PANEL_TABS.map((item) => item.id).find((id) => id === raw);
  return tab ? { tab } : {};
}

/** A aba a partir da URL, já respeitando o papel de quem olha. */
export function panelTabFromSearch(search: PanelTabSearch, isAdmin: boolean): ModeratorTabId {
  return resolveActiveTab(search.tab ?? "reports", isAdmin);
}

/**
 * Lê a busca inteira do painel. Além da aba, aceita `ticket=<id>` — a notificação de aprovação
 * de Pix abre `/moderador?tab=support&ticket=...` direto no chamado. Sem aba, o ticket implica a
 * aba de suporte.
 */
export function parsePanelSearch(search: Record<string, unknown>): PanelTabSearch {
  const tab = parsePanelTab(search.tab);
  const ticket =
    typeof search.ticket === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(search.ticket)
      ? search.ticket
      : undefined;
  if (!ticket) return tab;
  return { tab: tab.tab ?? "support", ticket };
}
