import type { CosmeticShopItem } from "@rede-enois/design-system/domain";

/** Item da loja com os campos reais usados para ordenar e calcular economia. */
export type LojaCatalogItem = CosmeticShopItem & {
  priceMf?: number;
  releaseOrder?: number;
};
