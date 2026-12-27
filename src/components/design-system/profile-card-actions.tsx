import type { ReactNode } from "react";

/**
 * Linha de ações do cartão de perfil: edição, modo recrutador e ações de quem visita. No próprio
 * perfil ela mora dentro do `bio` do `ProfileCard` para ficar logo abaixo de `@username`.
 */
export function ProfileActionsRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
