import { useRouter } from "@tanstack/react-router";

import type { RouteFallbackViewProps } from "@/types/components/route-fallback-view-props";
import { Button, EmptyState, PageBackLink } from "@rede-enois/design-system/ui";

/**
 * Tela de rota que não carregou ou não existe: o mesmo estado vazio do design system para todas as
 * rotas dinâmicas. Sem `onRetry`, o botão invalida o roteador e roda o loader de novo.
 */
export function RouteFallbackView({
  icon,
  title,
  description,
  backHref,
  backLabel,
  retryLabel,
  onRetry,
}: RouteFallbackViewProps) {
  const router = useRouter();
  const retry = onRetry ?? (() => void router.invalidate());

  return (
    <EmptyState icon={icon} title={title} description={description}>
      {retryLabel ? (
        <Button size="sm" variant="outline" onClick={retry}>
          {retryLabel}
        </Button>
      ) : null}
      {backHref && backLabel ? <PageBackLink href={backHref}>{backLabel}</PageBackLink> : null}
    </EmptyState>
  );
}
