import type { PageResponse } from "@/types/application/api/page-response";
import type { Notification } from "@/types/application/notification/notification";
import type { NotificationListFilters } from "@/types/application/notification/notification-list-filters";
import type { NotificationPreferences } from "@/types/application/notification/notification-preferences";
import type { UnreadSummary } from "@/types/application/notification/unread-summary";
import type { InterfaceContext } from "@rede-enois/design-system/domain";

import { api, buildQuery } from "../api-client";

export const notificationsApi = {
  /**
   * `context`: notifications of that interface plus the account-wide ones (omitted = all).
   * `filters.read`: `false` traz só os não lidos e `true` só os lidos; omitido, traz os dois.
   * `filters.excludeKind`: tipos de aviso que ficam de fora, em maiúsculas.
   * `cursor` é opaco: repasse o `nextCursor` recebido.
   */
  list: (
    cursor?: string | null,
    limit = 20,
    context?: InterfaceContext,
    filters?: NotificationListFilters,
  ) =>
    api.get<PageResponse<Notification>>(
      `/notifications${buildQuery({ cursor, limit, context, read: filters?.read, excludeKind: filters?.excludeKind?.join(",") })}`,
    ),

  /** Unread count per area, for the menu and dock signals (same `context` filter as `list`). */
  unreadSummary: (context?: InterfaceContext) =>
    api.get<UnreadSummary>(`/notifications/unread-summary${buildQuery({ context })}`),

  markAsRead: (notificationId: string) => api.post<void>(`/notifications/${notificationId}/read`),

  markAllAsRead: () => api.post<void>("/notifications/read-all"),

  preferences: () => api.get<NotificationPreferences>("/me/notification-preferences"),

  /** Atualização parcial: só os campos enviados mudam; devolve todas as preferências. */
  updatePreferences: (data: Partial<Omit<NotificationPreferences, "updatedAt">>) =>
    api.put<NotificationPreferences>("/me/notification-preferences", data),
};
