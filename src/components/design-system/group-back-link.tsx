import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { ArrowLeft } from "lucide-react";

/**
 * O caminho de volta do grupo para a lista (#1229): a página do grupo abria sem saída a não ser o
 * menu. É o mesmo traço das telas internas (seta e texto), e mora aqui por ser view da rota.
 */
export function GroupBackLink() {
  return (
    <Link
      to="/grupos"
      className="inline-flex items-center gap-1.5 text-sm text-text-subtle transition hover:text-primary"
    >
      <ArrowLeft className="h-4 w-4" />

      <>{texts.groupPage.back}</>
    </Link>
  );
}
