import type { ElementType } from "react";

export type RouteFallbackViewProps = {
  icon: ElementType;
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  retryLabel?: string;
  onRetry?: () => void;
};
