import type { WalletEntry } from "@/types/application/wallet/wallet-entry";
import { describe, expect, it } from "vitest";

import { filterWalletEntries, walletSummary } from "./wallet-summary";

function entry(overrides: Partial<WalletEntry> = {}): WalletEntry {
  return {
    amount: 10_000,
    kind: "TRANSFER_IN",
    message: null,
    refId: null,
    createdAt: "2026-12-26T12:00:00Z",
    ...overrides,
  };
}

const entries: WalletEntry[] = [
  entry({ amount: 50_000, kind: "REWARD" }),
  entry({ amount: 25_000, kind: "AIRDROP" }),
  entry({ amount: 30_000, kind: "TRANSFER_IN" }),
  entry({ amount: -20_000, kind: "PURCHASE", refId: "loja-1" }),
  entry({ amount: -15_000, kind: "ESCROW_OUT", refId: "mkt-1" }),
  entry({ amount: -10_000, kind: "TRANSFER_OUT", refId: "tx-1" }),
];

describe("walletSummary", () => {
  it("soma entradas, saídas, recompensas e compras a partir do extrato real", () => {
    expect(walletSummary(entries)).toEqual({
      credits: 105_000,
      debits: 45_000,
      rewards: 75_000,
      purchases: 35_000,
      purchasesCount: 2,
      transactions: 6,
    });
  });

  it("extrato vazio zera tudo", () => {
    expect(walletSummary([])).toEqual({
      credits: 0,
      debits: 0,
      rewards: 0,
      purchases: 0,
      purchasesCount: 0,
      transactions: 0,
    });
  });

  it("saída não vira compra e entrada não vira recompensa", () => {
    const summary = walletSummary([
      entry({ amount: 5_000, kind: "TRANSFER_IN" }),
      entry({ amount: -5_000, kind: "TRANSFER_OUT" }),
      entry({ amount: 0, kind: "PURCHASE" }),
    ]);
    expect(summary).toMatchObject({
      credits: 5_000,
      debits: 5_000,
      rewards: 0,
      purchases: 0,
      purchasesCount: 0,
    });
  });
});

describe("filterWalletEntries", () => {
  it("todas devolve uma cópia na mesma ordem", () => {
    const result = filterWalletEntries(entries, "ALL");
    expect(result).toEqual(entries);
    expect(result).not.toBe(entries);
  });

  it("entradas e saídas filtram pelo sinal", () => {
    expect(filterWalletEntries(entries, "IN").map((item) => item.amount)).toEqual([
      50_000, 25_000, 30_000,
    ]);
    expect(filterWalletEntries(entries, "OUT").map((item) => item.amount)).toEqual([
      -20_000, -15_000, -10_000,
    ]);
  });

  it("recompensas e compras filtram pelo tipo", () => {
    expect(filterWalletEntries(entries, "REWARDS").map((item) => item.kind)).toEqual([
      "REWARD",
      "AIRDROP",
    ]);
    expect(filterWalletEntries(entries, "PURCHASES").map((item) => item.kind)).toEqual([
      "PURCHASE",
      "ESCROW_OUT",
    ]);
  });
});
