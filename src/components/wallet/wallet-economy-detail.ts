import type { RbuCalculo } from "@/types/application/wallet/rbu-calculo";
import type { RbuDashboard } from "@/types/application/wallet/rbu-dashboard";
import type { RbuView } from "@/types/application/wallet/rbu-view";
import type { RpaCriterion } from "@/types/application/wallet/rpa-criterion";
import type { RpaTitle } from "@/types/application/wallet/rpa-title";
import type { EconomiaLabels } from "@/types/components/wallet/economia-labels";
import type { EconomiaLinha } from "@/types/components/wallet/economia-linha";

import { formatFaisca } from "@/lib/faisca";

/** "R$ 0,000123" → a cotação em micro-reais, com 4 casas (a faísca vale centavos de centavo). */
export function cotacaoLabel(micros: number): string {
  return `R$ ${(micros / 1_000_000).toFixed(6).replace(".", ",")}`;
}

function mf(value: number | null | undefined): string {
  return formatFaisca(value ?? 0);
}

/** A revisão em vigor: automática (o cálculo) ou publicada pelo admin. */
export function origemDoValor(data: {
  dinamico?: boolean;
  politica?: RbuView["politica"];
}): "dinamico" | "manual" {
  if (data.dinamico === false) return "manual";
  if (data.politica?.origem === "manual") return "manual";
  return "dinamico";
}

/**
 * A conta por trás do valor do dia, na ordem em que ela acontece: lastro → teto por pessoa →
 * cotação → limites. Só mostra as linhas que o servidor mandou (o manual e o recibo antigo não
 * têm todas) — a tela nunca inventa um número que o cálculo não usou.
 */
export function calculoLinhas(
  calculo: RbuCalculo | null | undefined,
  labels: EconomiaLabels,
): EconomiaLinha[] {
  if (!calculo) return [];
  const linhas: EconomiaLinha[] = [];
  const add = (
    key: string,
    label: string,
    condition: boolean,
    value: () => string,
    alert = false,
  ) => {
    if (condition) linhas.push({ key, label, value: value(), alert });
  };
  const definido = (v: number | undefined): v is number => typeof v === "number";
  add("lastro", labels.lastroDisponivel, definido(calculo.lastroDisponivelMf), () =>
    mf(calculo.lastroDisponivelMf),
  );
  add(
    "reserva-operacional",
    labels.reservaOperacional,
    definido(calculo.reservaOperacionalMf),
    () => mf(calculo.reservaOperacionalMf),
  );
  add("horizonte", labels.horizonteLabel, definido(calculo.horizonteDias), () =>
    labels.horizonte(calculo.horizonteDias as number),
  );
  add("base", labels.baseElegivelLabel, definido(calculo.elegiveis), () =>
    labels.baseElegivel(calculo.elegiveis as number),
  );
  add("teto", labels.tetoPorPessoa, definido(calculo.tetoPorPessoaMf), () =>
    mf(calculo.tetoPorPessoaMf),
  );
  add("cotacao", labels.cotacaoLabel, definido(calculo.cotacaoMicros), () =>
    cotacaoLabel(calculo.cotacaoMicros as number),
  );
  add("ajuste", labels.ajustePorCotacao, definido(calculo.ajustePorCotacaoMf), () =>
    mf(calculo.ajustePorCotacaoMf),
  );
  add("anterior", labels.valorAnterior, definido(calculo.valorAnteriorMf), () =>
    mf(calculo.valorAnteriorMf),
  );
  add("calculado", labels.valorCalculado, definido(calculo.valorCalculadoMf), () =>
    mf(calculo.valorCalculadoMf),
  );
  add("valor", labels.valorDiario, definido(calculo.valorDiarioMf), () =>
    mf(calculo.valorDiarioMf),
  );
  if (calculo.limitadoPelaVariacao) {
    linhas.push({
      key: "limitado-variacao",
      label: labels.valorDiario,
      value: labels.limitadoPelaVariacao,
    });
  }
  if (calculo.limitadoPeloTeto) {
    linhas.push({
      key: "limitado-teto",
      label: labels.valorDiario,
      value: labels.limitadoPeloTeto,
    });
  }
  if (calculo.limitadoPeloPiso) {
    linhas.push({
      key: "limitado-piso",
      label: labels.valorDiario,
      value: labels.limitadoPeloPiso,
    });
  }
  if (calculo.semLastro) {
    linhas.push({
      key: "sem-lastro",
      label: labels.valorDiario,
      value: labels.semLastro,
      alert: true,
    });
  }
  return linhas;
}

/** Por que cada conta ficou de fora hoje, em ordem decrescente (o painel do admin). */
export function motivosLinhas(
  motivos: Record<string, number> | null | undefined,
  labels: EconomiaLabels,
): EconomiaLinha[] {
  if (!motivos) return [];
  return Object.entries(motivos)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([motivo, count]) => ({
      key: motivo,
      label: labels.motivos[motivo] ?? motivo,
      value: String(count),
    }));
}

/** A conferência do mês com o ledger: bate ou divergiu, e por quanto. */
export function conferenciaLinhas(
  data: Pick<RbuDashboard, "conferencia"> | null | undefined,
  mes: string,
  labels: EconomiaLabels,
): EconomiaLinha[] {
  const conferencia = data?.conferencia;
  if (!conferencia) {
    return [
      { key: "conferencia", label: labels.conferenciaTitle, value: labels.conferenciaVazia(mes) },
    ];
  }
  return [
    {
      key: "conferencia",
      label: labels.conferenciaTitle,
      value: conferencia.coerente
        ? labels.conferenciaOk(conferencia.mes)
        : labels.conferenciaDivergencia(conferencia.mes),
      alert: !conferencia.coerente,
    },
    {
      key: "coerente",
      label: labels.coerente,
      value: conferencia.coerente ? labels.coerente : labels.divergente,
      alert: !conferencia.coerente,
    },
    { key: "creditos", label: labels.creditos, value: String(conferencia.creditos) },
    { key: "lancamentos", label: labels.lancamentos, value: String(conferencia.lancamentos) },
    { key: "creditos-mf", label: labels.creditos, value: mf(conferencia.creditosMf) },
    { key: "ledger-mf", label: labels.lancamentos, value: mf(conferencia.ledgerMf) },
  ];
}

/** O painel: disponível (o que o orçamento ainda cobre) separado do reservado. */
export function painelLinhas(
  data: RbuDashboard | null | undefined,
  labels: EconomiaLabels,
): EconomiaLinha[] {
  if (!data) return [];
  return [
    { key: "cofre", label: labels.cofre, value: mf(data.cofreMf) },
    {
      key: "reserva-rbu",
      label: labels.reservaRbu,
      value: mf(data.reservaRbuMf ?? data.reservaMf),
    },
    { key: "orcamento", label: labels.orcamento, value: mf(data.orcamentoMf) },
    { key: "comprometido", label: labels.comprometido, value: mf(data.comprometidoMf) },
    { key: "disponivel", label: labels.disponivel, value: mf(data.disponivelMf) },
    { key: "projecao-mensal", label: labels.projecaoMensal, value: mf(data.projecaoMensalMf) },
    { key: "projecao-anual", label: labels.projecaoAnual, value: mf(data.projecaoAnualMf) },
  ];
}

/**
 * Os títulos do RPA com o MOTIVO: recebido ou não pago, sempre com a justificativa e o domínio.
 * A recusa não some da história — é o que deixa a pessoa entender a regra.
 */
export function titulosComMotivo(
  titulos: RpaTitle[],
  labels: {
    paid: string;
    rejected: string;
    domain: (domain: string) => string;
    noReason: string;
  },
): { key: string; label: string; detail: string; valueLabel: string; paid: boolean }[] {
  return titulos.map((title) => {
    const paid = title.status === "PAID";
    const status = paid ? labels.paid : labels.rejected;
    const dominio = labels.domain(title.dominio);
    const motivo = title.justificativa ?? labels.noReason;
    return {
      key: title.ref,
      label: `${dominio} · ${status}`,
      detail: motivo,
      valueLabel: paid ? formatFaisca(title.valorMf) : formatFaisca(0),
      paid,
    };
  });
}

/** Os critérios de cada domínio, na forma de uma lista de linhas (domínio → como decide). */
export function criteriosLinhas(criterios: RpaCriterion[]): EconomiaLinha[] {
  return criterios.map((criterio) => ({
    key: criterio.dominio,
    label: criterio.dominio,
    value: criterio.como,
  }));
}
