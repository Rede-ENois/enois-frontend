import type { TransferQuote } from "@/types/application/wallet/transfer-quote";
import { describe, expect, it } from "vitest";

import {
  adminDomainBudgets,
  economyReason,
  economyRewards,
  rejectedTitleReward,
  rpaRefLabel,
  rpaTituloView,
  transferFeeView,
} from "./wallet-economy";

const quote: TransferQuote = {
  valor: 50_000,
  taxa: 1_000,
  totalDebitado: 51_000,
  valorRecebido: 50_000,
  isenta: false,
  motivo: "NONE",
  franquiaUsada: 300_000,
  franquiaRestante: 0,
  taxaBps: 200,
  revisaoPolitica: 1,
  gorjetaMax: 10_000,
};

describe("wallet-economy: leitura dos lançamentos", () => {
  it("o crédito da renda básica é rbu: e título rpa: é contribuição", () => {
    expect(economyReason({ kind: "REWARD", refId: "rbu:u1:2026-12-05", message: "x" })).toBe("rbu");
    expect(
      economyReason({
        kind: "REWARD",
        refId: "rpa:rpa-2026W49:publications:post_1",
        message: null,
      }),
    ).toBe("rpa");
  });

  it("outros lançamentos e transferências não entram nos recebimentos da economia", () => {
    expect(economyReason({ kind: "AIRDROP", refId: "airdrop:u1", message: null })).toBeNull();
    // A presença paga por ação real do dia não é renda básica.
    expect(
      economyReason({ kind: "REWARD", refId: "presenca:u1:2026-12-05", message: null }),
    ).toBeNull();
    expect(economyReason({ kind: "TRANSFER_IN", refId: "p2p_1", message: null })).toBeNull();
  });

  it("o ref do título revela o domínio", () => {
    expect(rpaRefLabel("rpa:rpa-2026W49:publications:post_1")).toBe("publications");
    expect(rpaRefLabel("rpa:rpa-2026W49:comments:c1")).toBe("comments");
  });

  it("título recusado vira registro informativo com o motivo; pago não (já está no extrato)", () => {
    const date = () => "02/12/2026";
    expect(
      rejectedTitleReward(
        {
          ref: "rpa:rpa-2026W49:comments:c1",
          status: "PAID",
          justificativa: "ok",
          decididoEm: "2026-12-02",
        },
        date,
      ),
    ).toBeNull();
    const rejected = rejectedTitleReward(
      {
        ref: "rpa:rpa-2026W49:comments:c1",
        status: "REJECTED",
        justificativa: "RPA_SCORE: score 35 abaixo do piso 40.",
        decididoEm: "2026-12-02",
      },
      date,
    );
    expect(rejected?.title).toContain("comments");
    expect(rejected?.reason).toBe("RPA_SCORE: score 35 abaixo do piso 40.");
    expect(rejected?.dateLabel).toBe("02/12/2026");
  });
});

describe("wallet-economy: o extrato da economia", () => {
  const labels = {
    rbu: "renda básica",
    contribution: (domain: string) => `contribuição · ${domain}`,
    fallback: (kind: string) => kind,
  };
  const date = () => "05/12/2026";

  it("cada recebimento vira uma linha com valor em faíscas, motivo e data", () => {
    const rewards = economyRewards(
      [
        {
          kind: "REWARD",
          refId: "rbu:u1:2026-12-05",
          message: null,
          amount: 3_000,
          createdAt: "2026-12-05",
        },
        {
          kind: "REWARD",
          refId: "rpa:rpa-2026W49:publications:post_1",
          message: "Título do RPA: publicações",
          amount: 12_000,
          createdAt: "2026-12-02",
        },
        {
          kind: "TRANSFER_IN",
          refId: "p2p_1",
          message: null,
          amount: 50_000,
          createdAt: "2026-12-01",
        },
      ],
      labels,
      date,
    );
    expect(rewards).toHaveLength(2);
    expect(rewards[0]).toMatchObject({
      kind: "rbu",
      title: "renda básica",
      reason: "REWARD",
      amountLabel: "3 faíscas",
      dateLabel: "05/12/2026",
    });
    expect(rewards[1]).toMatchObject({
      kind: "rpa",
      title: "contribuição · publications",
      reason: "Título do RPA: publicações",
      amountLabel: "12 faíscas",
    });
  });

  it("título pago mostra o ciclo, o domínio e o +N; recusado mostra o motivo", () => {
    expect(
      rpaTituloView(
        {
          ciclo: "rpa-2026W49",
          dominio: "publications",
          ref: "rpa:rpa-2026W49:publications:post_1",
          valorMf: 10_000,
          status: "PAID",
          justificativa: "Publicação com conversa.",
        },
        { rejected: "Não pago" },
      ),
    ).toEqual({
      key: "rpa:rpa-2026W49:publications:post_1",
      label: "rpa-2026W49 · publications",
      detail: "Publicação com conversa.",
      valueLabel: "+10 faíscas",
      paid: true,
    });
    expect(
      rpaTituloView(
        {
          ciclo: "rpa-2026W49",
          dominio: "comments",
          ref: "rpa:rpa-2026W49:comments:c1",
          valorMf: 0,
          status: "REJECTED",
          justificativa: "Score abaixo do piso.",
        },
        { rejected: "Não pago" },
      ),
    ).toMatchObject({ valueLabel: "Não pago", paid: false });
  });
});

describe("wallet-economy: prévia da taxa", () => {
  it("mostra valor, taxa, total e o que quem recebe ganha — em faíscas e fagulhas", () => {
    const view = transferFeeView(quote);
    expect(view.amountLabel).toBe("50 faíscas");
    expect(view.feeLabel).toBe("1 faísca");
    expect(view.totalLabel).toBe("51 faíscas");
    expect(view.receivedLabel).toBe("50 faíscas");
    expect(view.exempt).toBe(false);
    expect(view.franchiseLeftLabel).toBe("0 faíscas");
  });

  it("isento não mostra franquia restante e explica o motivo", () => {
    const view = transferFeeView({ ...quote, taxa: 0, isenta: true, motivo: "FRANCHISE" });
    expect(view.exempt).toBe(true);
    expect(view.exemptReason).toBe("Cabe na franquia do mês: isenta de taxa.");
    expect(view.franchiseLeftLabel).toBeNull();
    expect(transferFeeView({ ...quote, taxa: 0, isenta: true, motivo: "TIP" }).exemptReason).toBe(
      "Gorjeta pequena: isenta de taxa.",
    );
  });

  it("orçamento por domínio do RPA em faíscas", () => {
    expect(
      adminDomainBudgets([
        { domain: "PUBLICATIONS", budgetMf: 28_000, spentMf: 12_000, unusedMf: 16_000 },
      ]),
    ).toEqual([
      {
        domain: "PUBLICATIONS",
        budgetLabel: "28 faíscas",
        spentLabel: "12 faíscas",
        unusedLabel: "16 faíscas",
      },
    ]);
    expect(adminDomainBudgets(undefined)).toEqual([]);
  });
});
