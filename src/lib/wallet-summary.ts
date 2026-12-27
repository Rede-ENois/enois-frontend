import type { EntryFilter } from "@/types/application/wallet/entry-filter";
import type { WalletEntry } from "@/types/application/wallet/wallet-entry";
import type { WalletSummary } from "@/types/application/wallet/wallet-summary";

const PURCHASE_KINDS = new Set(["PURCHASE", "ESCROW_OUT"]);
const REWARD_KINDS = new Set(["REWARD", "AIRDROP"]);

export function walletSummary(entries: readonly WalletEntry[]): WalletSummary {
  let credits = 0;
  let debits = 0;
  let rewards = 0;
  let purchases = 0;
  let purchasesCount = 0;
  for (const entry of entries) {
    if (entry.amount > 0) {
      credits += entry.amount;
      if (REWARD_KINDS.has(entry.kind)) rewards += entry.amount;
    } else if (entry.amount < 0) {
      const abs = Math.abs(entry.amount);
      debits += abs;
      if (PURCHASE_KINDS.has(entry.kind)) {
        purchases += abs;
        purchasesCount += 1;
      }
    }
  }
  return {
    credits,
    debits,
    rewards,
    purchases,
    purchasesCount,
    transactions: entries.length,
  };
}

export function filterWalletEntries(
  entries: readonly WalletEntry[],
  filter: EntryFilter,
): WalletEntry[] {
  switch (filter) {
    case "IN":
      return entries.filter((entry) => entry.amount > 0);
    case "OUT":
      return entries.filter((entry) => entry.amount < 0);
    case "REWARDS":
      return entries.filter((entry) => entry.amount > 0 && REWARD_KINDS.has(entry.kind));
    case "PURCHASES":
      return entries.filter((entry) => entry.amount < 0 && PURCHASE_KINDS.has(entry.kind));
    default:
      return [...entries];
  }
}
