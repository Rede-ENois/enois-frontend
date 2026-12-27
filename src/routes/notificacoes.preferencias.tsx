import { createFileRoute, redirect } from "@tanstack/react-router";

import { requireAuth } from "@/lib/require-auth";

/** As preferências de aviso agora vivem na página "Notificações" da central. */
export const Route = createFileRoute("/notificacoes/preferencias")({
  beforeLoad: () => {
    requireAuth();
    throw redirect({ to: "/configuracoes/notificacoes", replace: true });
  },
});
