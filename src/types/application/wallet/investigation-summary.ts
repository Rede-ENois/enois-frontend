/** Uma contestação anterior de um dos lados. */
export type InvestigationSummary = {
  id: string;
  state: "OPEN" | "INVESTIGATING" | "UPHELD" | "REJECTED";
  amount: number;
  reason: string;
  createdAt: string;
};
