import type { ReactNode } from "react";

/** A fila de propostas de punição: carregando, vazia ou a lista de cartões. */
export type SanctionQueueViewProps = {
  title: string;
  empty: string;
  loading: boolean;
  count: number;
  children: ReactNode;
};
