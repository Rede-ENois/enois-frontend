import type { RpaCycle } from "./rpa-cycle";
import type { RpaDomainBudget } from "./rpa-domain-budget";

/** O painel do RPA (GET /admin/carteira/rpa): parâmetros, ciclos e orçamento por domínio. */
export type RpaDashboard = {
  habilitado: boolean;
  cicloAtual: string;
  dominios: string[];
  parametros: {
    orcamentoCicloMf: number;
    orcamentoCicloFaiscas: number;
    tituloBaseMf: number;
    pisoScore: number;
    tetoPadraoPorPessoa: number;
  };
  ciclos: RpaCycle[];
  cicloAberto: RpaCycle | null;
  orcamentoPorDominio?: RpaDomainBudget[];
};
