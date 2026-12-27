import { createFileRoute, redirect } from "@tanstack/react-router";

import { requireAuth } from "@/lib/require-auth";

/**
 * A página única de "Aparência e personalização" foi dividida em páginas por categoria na
 * central. O endereço antigo leva para "Aparência do aplicativo" para não quebrar links.
 */
export const Route = createFileRoute("/conta_/aparencia")({
  beforeLoad: () => {
    requireAuth();
    throw redirect({ to: "/configuracoes/aparencia", replace: true });
  },
});
