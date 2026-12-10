/**
 * Os rótulos das telas de economia: textos de `texts` montados em um objeto só, para a tela não
 * carregar strings nem decidir formato.
 */
export type EconomiaLabels = {
  origemDinamica: string;
  origemManual: string;
  valorManualAviso: string;
  cotacaoLabel: string;
  tendencia: Record<string, string>;
  lastroDisponivel: string;
  reservaOperacional: string;
  horizonteLabel: string;
  baseElegivelLabel: string;
  horizonte: (dias: number) => string;
  baseElegivel: (pessoas: number) => string;
  tetoPorPessoa: string;
  ajustePorCotacao: string;
  valorAnterior: string;
  valorCalculado: string;
  valorDiario: string;
  limitadoPelaVariacao: string;
  limitadoPeloTeto: string;
  limitadoPeloPiso: string;
  semLastro: string;
  proximoPagamento: (dia: string) => string;
  comoEChamado: string;
  motivos: Record<string, string>;
  motivosTitle: string;
  conferenciaTitle: string;
  conferenciaOk: (mes: string) => string;
  conferenciaDivergencia: (mes: string) => string;
  conferenciaVazia: (mes: string) => string;
  coerente: string;
  divergente: string;
  creditos: string;
  lancamentos: string;
  orcamento: string;
  comprometido: string;
  disponivel: string;
  projecaoMensal: string;
  projecaoAnual: string;
  cofre: string;
  reservaRbu: string;
  criteriosTitle: string;
};
