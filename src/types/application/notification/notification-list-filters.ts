/** Filtros que o servidor aplica antes de cortar a página; sem nenhum, vêm todos os avisos. */
export type NotificationListFilters = {
  read?: boolean;
  excludeKind?: readonly string[];
};
