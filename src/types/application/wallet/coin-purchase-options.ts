import type { CoinPurchaseQuote } from "./coin-purchase-quote";

export type CoinPurchaseOptions = {
  enabled: boolean;
  feeBps: number;
  maxShareBps: number;
  cotacaoBrlMicros: number;
  cofreMf: number;
  presets: CoinPurchaseQuote[];
};
