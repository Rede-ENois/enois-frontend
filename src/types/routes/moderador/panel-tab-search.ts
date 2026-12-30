import type { ModeratorTabId } from "@/types/routes/moderador/moderator-tab-id";

/** A aba guardada na URL (`/moderador?tab=...`) e o chamado em foco (`&ticket=...`). */
export type PanelTabSearch = { tab?: ModeratorTabId; ticket?: string };
