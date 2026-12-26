import type { ReactNode } from "react";

/** Lista administrativa: carregando, vazia (texto) ou itens. */
export type AdminListViewProps = {
  loading: boolean;
  empty: string;
  count: number;
  children: ReactNode;
};
