import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * O endereço antigo dos jogos diários agora leva para a tela própria de Palavras. O Labirinto
 * antigo e o Blocos ficaram ocultos no front (componentes/APIs preservados para a recriação e
 * a aposentadoria planejadas).
 */
export const Route = createFileRoute("/jogos-diarios")({
  beforeLoad: () => {
    throw redirect({ to: "/palavras" });
  },
});
