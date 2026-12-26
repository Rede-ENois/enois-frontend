import type { ReactNode } from "react";

/** Linha de lista administrativa já pronta para um `<ul>`. */
export type AdminListRowViewProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};
