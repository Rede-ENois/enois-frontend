import type { CosmeticShopProps } from "@rede-enois/design-system/domain";

import type { CapaEmHtml } from "./capa-em-html";
import type { GanchosDoLook } from "./ganchos-do-look";
import type { LojaCatalogCollection } from "./loja-catalog-collection";
import type { LojaCatalogItem } from "./loja-catalog-item";

export type CosmeticCatalogProps = Omit<CosmeticShopProps, "items" | "collections"> &
  GanchosDoLook & {
    items?: LojaCatalogItem[];
    collections?: LojaCatalogCollection[];
    /** A capa em HTML de quem está comprando, usada na prévia do perfil. */
    bannerHtml?: CapaEmHtml;
    /** Saldo real em milésimos, para a confirmação de compra. */
    balanceMf?: number | null;
  };
