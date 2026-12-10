import type { texts } from "@/texts";
import type { EconomiaLabels } from "@/types/components/wallet/economia-labels";

/**
 * O que o painel do administrador precisa da renda básica: os rótulos da conta do dia (em
 * `texts.wallet.economy.rbu`) e o aviso de valor manual vindo de `texts.moderator.economy`.
 */
export type RbuAdminLabels = EconomiaLabels & {
  rbuTexts: (typeof texts)["wallet"]["economy"]["rbu"];
};
