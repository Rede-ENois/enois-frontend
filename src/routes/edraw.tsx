import { createFileRoute, redirect } from "@tanstack/react-router";

/** Atalho antigo/direto para o Édraw dentro da área de jogos. */
export const Route = createFileRoute("/edraw")({
  beforeLoad: () => {
    throw redirect({ to: "/games", search: { categoria: "edraw" } });
  },
});
