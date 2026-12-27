import type { ReactNode } from "react";

import { Link } from "@tanstack/react-router";

import { ArrowLeft } from "lucide-react";

/**
 * Caminho de volta para a página Conta (`/configuracoes/conta`) nas telas de conta e segurança (silenciados, bloqueados,
 * segurança). Mora aqui porque desenha markup e a regra `no-front-markup` proíbe isso na rota.
 */
export function AccountBackLink({ children }: { children: ReactNode }) {
  return (
    <Link
      to="/configuracoes/conta"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />

      <>{children}</>
    </Link>
  );
}
