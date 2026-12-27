export type StorePurchaseRequest = {
  kind: "item" | "look";
  id: string;
  name: string;
  priceLabel: string;
  priceMf?: number;
};
