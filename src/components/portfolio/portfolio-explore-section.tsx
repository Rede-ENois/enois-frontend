import type { ReactNode } from "react";

import { texts } from "@/texts";
import { PortfolioCard, PortfolioExploreError } from "@rede-enois/design-system/domain";

import { useMyPortfolioEntry } from "@/lib/portfolio/use-my-portfolio-entry";

const EDITOR_HREF = "/portfolio/editar";

/**
 * O card de vitrines no Explorar, com o hub como conteúdo: um cartão só, não a grade de vitrines
 * soltas entre as salas. Publicada, a própria vitrine é o `PortfolioCard` do design system no modo
 * "sua vitrine"; sem publicação, ele vira o convite para montar a dela, direto no editor. As
 * outras vitrines moram em `/vitrines`, atrás do card de lá.
 *
 * Enquanto a própria vitrine chega, o hub desenha sozinho; se ela falha, o aviso com "tentar de
 * novo" vem antes do hub em vez de o card sumir sem explicação.
 */
export function PortfolioExploreSection({ children }: { children: ReactNode }) {
  const mine = useMyPortfolioEntry();

  if (mine.isPending) return <>{children}</>;

  if (mine.isError) {
    return (
      <>
        <PortfolioExploreError
          message={texts.portfolio.loadError}
          retryLabel={texts.portfolio.retry}
          onRetry={() => void mine.refetch()}
        />

        {children}
      </>
    );
  }

  return (
    <>
      <PortfolioCard card={mine.data.card} editorHref={EDITOR_HREF} mine />
      {children}
    </>
  );
}
