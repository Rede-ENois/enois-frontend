import { useMemo } from "react";

import { texts } from "@/texts";
import type { EconomiaLabels } from "@/types/components/wallet/economia-labels";

/**
 * Os rótulos das telas de economia, montados de `texts.wallet.economy.rbu` uma vez por render. A
 * aba da carteira e o painel do admin leem o mesmo objeto: uma string nova entra em `texts` e
 * aparece nos dois lugares.
 */
export function useEconomiaLabels(): EconomiaLabels {
  return useMemo(() => {
    const t = texts.wallet.economy.rbu;
    return {
      origemDinamica: t.dinamico,
      origemManual: t.manual,
      valorManualAviso: t.valorManualAviso,
      cotacaoLabel: t.cotacaoLabel,
      tendencia: t.tendencia,
      lastroDisponivel: t.lastroDisponivel,
      reservaOperacional: t.reservaOperacional,
      horizonteLabel: t.horizonteLabel,
      baseElegivelLabel: t.baseElegivelLabel,
      horizonte: t.horizonte,
      baseElegivel: t.baseElegivel,
      tetoPorPessoa: t.tetoPorPessoa,
      ajustePorCotacao: t.ajustePorCotacao,
      valorAnterior: t.valorAnterior,
      valorCalculado: t.valorCalculado,
      valorDiario: t.valorDiario,
      limitadoPelaVariacao: t.limitadoPelaVariacao,
      limitadoPeloTeto: t.limitadoPeloTeto,
      limitadoPeloPiso: t.limitadoPeloPiso,
      semLastro: t.semLastro,
      proximoPagamento: t.proximoPagamento,
      comoEChamado: t.comoEChamado,
      motivos: t.motivos,
      motivosTitle: t.motivosTitle,
      conferenciaTitle: t.conferenciaTitle,
      conferenciaOk: t.conferenciaOk,
      conferenciaDivergencia: t.conferenciaDivergencia,
      conferenciaVazia: t.conferenciaVazia,
      coerente: t.coerente,
      divergente: t.divergente,
      creditos: t.creditos,
      lancamentos: t.lancamentos,
      orcamento: t.orcamento,
      comprometido: t.comprometido,
      disponivel: t.disponivel,
      projecaoMensal: t.projecaoMensal,
      projecaoAnual: t.projecaoAnual,
      cofre: t.cofre,
      reservaRbu: t.reservaRbu,
      criteriosTitle: t.criteriosTitle,
    };
  }, []);
}
