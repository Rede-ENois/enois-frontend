import type { RbuCalculo } from "@/types/application/wallet/rbu-calculo";
import type { EconomiaLabels } from "@/types/components/wallet/economia-labels";
import { describe, expect, it } from "vitest";

import {
  calculoLinhas,
  conferenciaLinhas,
  cotacaoLabel,
  criteriosLinhas,
  motivosLinhas,
  origemDoValor,
  painelLinhas,
  titulosComMotivo,
} from "@/components/wallet/wallet-economy-detail";

const labels: EconomiaLabels = {
  origemDinamica: "Calculado",
  origemManual: "Manual",
  valorManualAviso: "Valor manual em vigor.",
  cotacaoLabel: "Cotação",
  tendencia: { MAIS_VALIOSA: "subiu", MENOS_VALIOSA: "caiu", REFERENCIA: "na referência" },
  lastroDisponivel: "Lastro disponível",
  reservaOperacional: "Reserva operacional",
  horizonteLabel: "Horizonte",
  baseElegivelLabel: "Base elegível",
  horizonte: (dias) => `${dias} dias`,
  baseElegivel: (pessoas) => `${pessoas.toLocaleString("pt-BR")} pessoas`,
  tetoPorPessoa: "Teto por pessoa",
  cofre: "Cofre",
  reservaRbu: "Reserva do RBU",
  ajustePorCotacao: "Depois da cotação",
  valorAnterior: "Valor anterior",
  valorCalculado: "Valor calculado",
  valorDiario: "Valor do dia",
  limitadoPelaVariacao: "Limitado pela variação do dia",
  limitadoPeloTeto: "No teto da faixa",
  limitadoPeloPiso: "No piso da faixa",
  semLastro: "Sem lastro",
  proximoPagamento: (dia) => `Próximo pagamento: ${dia}`,
  comoEChamado: "Como é chamado",
  motivos: { ELIGIBLE: "Elegíveis", ACCOUNT_TOO_NEW: "Conta nova" },
  motivosTitle: "Por que não recebeu",
  conferenciaTitle: "Conferência",
  conferenciaOk: (mes) => `Fechada em ${mes}`,
  conferenciaDivergencia: (mes) => `Divergência em ${mes}`,
  conferenciaVazia: (mes) => `Ainda não conferida em ${mes}`,
  coerente: "Bate",
  divergente: "Não bate",
  creditos: "Créditos",
  lancamentos: "Lançamentos",
  orcamento: "Orçamento",
  comprometido: "Comprometido",
  disponivel: "Disponível",
  projecaoMensal: "Projeção do mês",
  projecaoAnual: "Projeção do ano",
  criteriosTitle: "Critérios",
};

const calculo: RbuCalculo = {
  cofreMf: 100_000_000_000,
  reservaOperacionalMf: 10_000_000_000,
  lastroDisponivelMf: 90_000_000_000,
  horizonteDias: 365,
  elegiveis: 1_000,
  cotacaoMicros: 10_000,
  tendenciaCotacao: "REFERENCIA",
  tetoPorPessoaMf: 246_575,
  ajustePorCotacaoMf: 246_575,
  valorAnteriorMf: 3_000,
  valorCalculadoMf: 246_575,
  valorDiarioMf: 4_500,
  limitadoPelaVariacao: true,
};

describe("cotacaoLabel", () => {
  it("mostra a cotação em reais com seis casas, na escrita brasileira", () => {
    expect(cotacaoLabel(10_000)).toBe("R$ 0,010000");
    expect(cotacaoLabel(3_471)).toBe("R$ 0,003471");
  });
});

describe("origemDoValor", () => {
  it("o cálculo dinâmico é a origem padrão", () => {
    expect(origemDoValor({ dinamico: true })).toBe("dinamico");
    expect(origemDoValor({})).toBe("dinamico");
  });

  it("um valor manual em vigor aparece como manual", () => {
    expect(origemDoValor({ dinamico: false })).toBe("manual");
    expect(origemDoValor({ politica: { origem: "manual" } })).toBe("manual");
  });
});

describe("calculoLinhas", () => {
  it("mostra a conta na ordem: lastro, horizonte, base, teto, cotação e o resultado", () => {
    const linhas = calculoLinhas(calculo, labels);
    expect(linhas.map((linha) => linha.key)).toEqual([
      "lastro",
      "reserva-operacional",
      "horizonte",
      "base",
      "teto",
      "cotacao",
      "ajuste",
      "anterior",
      "calculado",
      "valor",
      "limitado-variacao",
    ]);
    expect(linhas.find((linha) => linha.key === "lastro")?.value).toContain("90.000.000");
    expect(linhas.find((linha) => linha.key === "base")?.value).toBe("1.000 pessoas");
    expect(linhas.find((linha) => linha.key === "cotacao")?.value).toBe("R$ 0,010000");
  });

  it("sem cálculo não inventa linha", () => {
    expect(calculoLinhas(null, labels)).toEqual([]);
  });

  it("sem lastro pede atenção", () => {
    const linhas = calculoLinhas({ semLastro: true, valorDiarioMf: 1_000 }, labels);
    expect(linhas.find((linha) => linha.key === "sem-lastro")?.alert).toBe(true);
  });
});

describe("motivosLinhas", () => {
  it("ordena os motivos do maior para o menor e soma o elegível junto", () => {
    const linhas = motivosLinhas({ ACCOUNT_TOO_NEW: 3, ELIGIBLE: 10, BANNED: 0 }, labels);
    expect(linhas.map((linha) => linha.label)).toEqual(["Elegíveis", "Conta nova"]);
    expect(linhas.map((linha) => linha.value)).toEqual(["10", "3"]);
  });
});

describe("conferenciaLinhas", () => {
  it("sem conferência do mês diz que ainda não conferiu", () => {
    expect(conferenciaLinhas(null, "2026-12", labels)[0]?.value).toBe(
      "Ainda não conferida em 2026-12",
    );
  });

  it("divergência fica em destaque com os dois lados", () => {
    const linhas = conferenciaLinhas(
      {
        conferencia: {
          mes: "2026-12",
          coerente: false,
          creditos: 10,
          lancamentos: 9,
          creditosMf: 30_000,
          ledgerMf: 27_000,
          conferidoEm: null,
          mensagem: "DIVERGÊNCIA",
        },
      },
      "2026-12",
      labels,
    );
    expect(linhas[0]).toMatchObject({ value: "Divergência em 2026-12", alert: true });
    expect(linhas.find((linha) => linha.key === "lancamentos")?.value).toBe("9");
  });
});

describe("painelLinhas", () => {
  it("separa disponível de reservado", () => {
    const linhas = painelLinhas(
      {
        hoje: "2026-12-10",
        fuso: "America/Sao_Paulo",
        valorDiarioMf: 4_500,
        valorDiarioFaiscas: 4.5,
        elegiveisHoje: 10,
        pagamentosHoje: 10,
        orcamentoMf: 1_000_000,
        comprometidoMf: 200_000,
        disponivelMf: 800_000,
        distribuidoNoMesMf: 45_000,
        reservaMf: 50_000,
        projecaoMensalMf: 1_395_000,
        projecaoAnualMf: 16_425_000,
        falhas: 0,
        baseContas: 12,
      },
      labels,
    );
    expect(linhas.map((linha) => linha.key)).toContain("disponivel");
    expect(linhas.map((linha) => linha.key)).toContain("reserva-rbu");
  });
});

describe("titulosComMotivo", () => {
  it("o recusado aparece com o motivo e sem valor recebido", () => {
    const [recusado, pago] = titulosComMotivo(
      [
        {
          ciclo: "rpa-2026W49",
          dominio: "comments",
          origem: "c1",
          valorMf: 0,
          valorFaiscas: 0,
          status: "REJECTED",
          justificativa: "Comentário curto",
          sinais: null,
          ref: "rpa:x",
          decididoEm: null,
        },
        {
          ciclo: "rpa-2026W48",
          dominio: "publications",
          origem: "p1",
          valorMf: 5_000,
          valorFaiscas: 5,
          status: "PAID",
          justificativa: "Conversa real",
          sinais: null,
          ref: "rpa:y",
          decididoEm: null,
        },
      ],
      { paid: "Recebido", rejected: "Não pago", domain: (d) => d, noReason: "Sem justificativa" },
    );
    expect(recusado).toMatchObject({ paid: false, detail: "Comentário curto" });
    expect(recusado?.valueLabel).toBe("0 faíscas");
    expect(pago).toMatchObject({ paid: true, detail: "Conversa real" });
  });
});

describe("criteriosLinhas", () => {
  it("cada domínio vira uma linha com o critério", () => {
    expect(criteriosLinhas([{ dominio: "comments", como: "Conversa real" }])).toEqual([
      { key: "comments", label: "comments", value: "Conversa real" },
    ]);
  });
});
