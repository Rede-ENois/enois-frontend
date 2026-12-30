export type CoinPurchaseQuote = {
  amountCents: number;
  feeCents: number;
  netCents: number;
  baseRateMicros: number;
  effectiveRateMicros: number;
  impactBps: number;
  shareBps: number;
  sparkAmountMf: number;
  allowed: boolean;
};
