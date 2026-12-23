import type { ReactNode } from "react";

/**
 * A cópia do card da própria vitrine que aparece só no celular (#1471): o `PageHeader` com
 * `destaque` esconde o conteúdo extra abaixo de `md` (lá o card espremia a busca), então a rota
 * renderiza esta cópia logo depois do cabeçalho, como primeiro item da lista. Recebe o card pronto
 * para não duplicar a árvore; a classe responsiva mora aqui porque view de rota permite markup.
 */
export function OwnVitrineMobile({ children }: { children: ReactNode }) {
  return <div className="md:hidden">{children}</div>;
}
