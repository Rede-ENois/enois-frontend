import type { CosmeticKind } from "@rede-enois/design-system/domain";

import type { StoreSort } from "./store-sort";

export type StoreFilters = {
  query: string;
  kind: CosmeticKind | "ALL";
  /** Id da coleção, "ALL" ou "CLASSICS" (itens sem coleção). */
  collection: string;
  sort: StoreSort;
};
