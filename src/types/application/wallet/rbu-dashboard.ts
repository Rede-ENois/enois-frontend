/** O painel da renda básica (GET /admin/carteira/rbu). */
export type RbuDashboard = {
  hoje: string;
  fuso: string;
  valorDiarioMf: number;
  valorDiarioFaiscas: number;
  elegiveisHoje: number;
  pagamentosHoje: number;
  orcamentoMf: number;
  comprometidoMf: number;
  disponivelMf: number;
  distribuidoNoMesMf: number;
  reservaMf: number;
  projecaoMensalMf: number;
  projecaoAnualMf: number;
  falhas: number;
  baseContas: number;
};
