import { createFileRoute, redirect } from "@tanstack/react-router";

import { requireAuth } from "@/lib/require-auth";

/**
 * O hub antigo de conta virou a categoria "Conta" da central de configurações. O endereço
 * antigo continua existindo e leva para a página nova, preservando links e favoritos.
 */
export const Route = createFileRoute("/conta")({
  beforeLoad: () => {
    requireAuth();
    throw redirect({ to: "/configuracoes/conta", replace: true });
  },
});
