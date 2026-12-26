import type { ReactNode } from "react";

/** Cartão de seção com o título no mesmo estilo das outras áreas do painel. */
export type AdminSectionCardViewProps = {
  title: string;
  description?: string;
  children: ReactNode;
};
