import type { ExperienciasLojaCatalogoItem } from "./experiencias-loja-catalogo-item";

/** Resultado da compra de um cosmético na carteira oficial. */
export type ExperienciasLojaCompra = {
  item: ExperienciasLojaCatalogoItem;
  alreadyOwned: boolean;
  balanceMf: number;
};
