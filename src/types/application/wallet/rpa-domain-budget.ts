/** O orçamento de um ciclo do RPA por domínio (linha de `coin_rpa_domain_budgets`). */
export type RpaDomainBudget = {
  domain: string;
  budgetMf: number;
  spentMf: number;
  unusedMf: number;
};
