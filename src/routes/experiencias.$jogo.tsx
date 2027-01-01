import { createFileRoute, redirect } from "@tanstack/react-router";

import { texts } from "@/texts";

import { isExperienciasGameId } from "@/lib/experiencias/jogos";

import { AppContainer } from "@/components/app-container";
import { ExperienciasAnzolPage } from "@/components/experiencias/experiencias-anzol-page";
import { ExperienciasBalancaPage } from "@/components/experiencias/experiencias-balanca-page";
import { ExperienciasCestaPage } from "@/components/experiencias/experiencias-cesta-page";
import { ExperienciasCircuitoPage } from "@/components/experiencias/experiencias-circuito-page";
import { ExperienciasDesviaPage } from "@/components/experiencias/experiencias-desvia-page";
import { ExperienciasEcoPage } from "@/components/experiencias/experiencias-eco-page";
import { ExperienciasEmpilhaPage } from "@/components/experiencias/experiencias-empilha-page";
import { ExperienciasGatosPage } from "@/components/experiencias/experiencias-gatos-page";
import { ExperienciasLabirintoPage } from "@/components/experiencias/experiencias-labirinto-page";
import { ExperienciasNaMoscaPage } from "@/components/experiencias/experiencias-na-mosca-page";
import { ExperienciasParesPage } from "@/components/experiencias/experiencias-pares-page";
import { ExperienciasPulaPage } from "@/components/experiencias/experiencias-pula-page";
import { ExperienciasQuebraCabecaPage } from "@/components/experiencias/experiencias-quebra-cabeca-page";
import { ExperienciasRitmoPage } from "@/components/experiencias/experiencias-ritmo-page";
import { ExperienciasTracoPage } from "@/components/experiencias/experiencias-traco-page";

export const Route = createFileRoute("/experiencias/$jogo")({
  beforeLoad: ({ params }) => {
    if (!isExperienciasGameId(params.jogo)) {
      throw redirect({ to: "/experiencias" });
    }
  },
  head: () => ({ meta: [{ title: texts.experiencias.seoTitle }] }),
  component: ExperienciaJogoRoute,
});

function ExperienciaJogoRoute() {
  const { jogo } = Route.useParams();
  return (
    <AppContainer>
      {jogo === "eco" ? (
        <ExperienciasEcoPage />
      ) : jogo === "empilha" ? (
        <ExperienciasEmpilhaPage />
      ) : jogo === "ritmo" ? (
        <ExperienciasRitmoPage />
      ) : jogo === "anzol" ? (
        <ExperienciasAnzolPage />
      ) : jogo === "desvia" ? (
        <ExperienciasDesviaPage />
      ) : jogo === "pares" ? (
        <ExperienciasParesPage />
      ) : jogo === "gatos" ? (
        <ExperienciasGatosPage />
      ) : jogo === "labirinto" ? (
        <ExperienciasLabirintoPage />
      ) : jogo === "circuito" ? (
        <ExperienciasCircuitoPage />
      ) : jogo === "cesta" ? (
        <ExperienciasCestaPage />
      ) : jogo === "pula" ? (
        <ExperienciasPulaPage />
      ) : jogo === "balanca" ? (
        <ExperienciasBalancaPage />
      ) : jogo === "traco" ? (
        <ExperienciasTracoPage />
      ) : jogo === "quebra_cabeca" ? (
        <ExperienciasQuebraCabecaPage />
      ) : (
        <ExperienciasNaMoscaPage />
      )}
    </AppContainer>
  );
}
