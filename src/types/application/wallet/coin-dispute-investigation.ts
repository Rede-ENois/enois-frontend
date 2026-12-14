import type { InvestigationParty } from "./investigation-party";
import type { InvestigationReport } from "./investigation-report";
import type { InvestigationReversal } from "./investigation-reversal";
import type { InvestigationSummary } from "./investigation-summary";
import type { InvestigationTransfer } from "./investigation-transfer";

/**
 * O retrato investigativo de UMA contestação (GET /admin/carteira/disputas/{id}).
 *
 * Só leitura e só fatos objetivos: `inconsistencies` são divergências entre registros, não
 * veredito. Valores em milésimos de faísca (a tela formata).
 */
export type CoinDisputeInvestigation = {
  id: string;
  state: "OPEN" | "INVESTIGATING" | "UPHELD" | "REJECTED";
  entryRef: string;
  amount: number;
  reason: string;
  description: string;
  createdAt: string;
  reviewNote?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  sender: InvestigationParty;
  receiver: InvestigationParty;
  transfer: InvestigationTransfer;
  report?: InvestigationReport | null;
  senderDisputes: InvestigationSummary[];
  receiverDisputes: InvestigationSummary[];
  reversal: InvestigationReversal;
  inconsistencies: string[];
};
