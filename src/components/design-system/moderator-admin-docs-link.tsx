import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { FileText } from "lucide-react";

/**
 * O atalho de `/admin/documentos` dentro do grupo de administração do painel de moderador: a
 * publicação dos documentos legais é página própria, não aba de fila. Mora aqui porque desenha
 * markup e a regra `no-front-markup` proíbe isso na rota.
 */
export function ModeratorAdminDocsLink() {
  return (
    <Link
      to="/admin/documentos"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-soft px-3 py-1.5 text-xs font-medium text-text-subtle transition hover:bg-surface-3 hover:text-text-strong"
    >
      <FileText className="h-3.5 w-3.5" />

      <>{texts.moderator.adminDocsLink}</>
    </Link>
  );
}
