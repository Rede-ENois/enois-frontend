import type { LookNaLoja } from "./look-na-loja";

/** Look com o preço real em milésimos, quando o servidor o torna calculável. */
export type LojaCatalogLook = LookNaLoja & { priceMf?: number };
