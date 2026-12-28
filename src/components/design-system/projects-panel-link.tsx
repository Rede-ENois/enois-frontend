import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { Button } from "@rede-enois/design-system/ui";
import { FolderKanban } from "lucide-react";

/**
 * Atalho visível para o painel de projetos da comunidade. Mora aqui porque desenha markup e a
 * regra `no-front-markup` proíbe isso nas rotas legadas de `/projetos`.
 */
export function ProjectsPanelLink() {
  return (
    <Button asChild variant="outline" size="sm" className="w-auto rounded-full gap-1.5">
      <Link to="/projetos/painel">
        <FolderKanban className="h-3.5 w-3.5" aria-hidden />

        <>{texts.projects.panel.title}</>
      </Link>
    </Button>
  );
}
