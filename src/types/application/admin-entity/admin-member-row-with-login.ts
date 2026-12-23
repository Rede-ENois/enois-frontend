import type { AdminMemberRowData } from "@rede-enois/design-system/domain";

/**
 * Linha da lista administrativa com o último login já formatado, campo que a view do design
 * system (`AdminMembersSection`) recebe desde a 0.52.9 (PR #543).
 */
export type AdminMemberRowWithLogin = AdminMemberRowData & { lastLoginLabel?: string | null };
