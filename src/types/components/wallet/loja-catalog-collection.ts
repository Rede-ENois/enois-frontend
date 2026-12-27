import type { CosmeticShopCollection } from "@rede-enois/design-system/domain";

import type { LojaCatalogLook } from "./loja-catalog-look";

export type LojaCatalogCollection = Omit<CosmeticShopCollection, "looks"> & {
  looks: LojaCatalogLook[];
};
