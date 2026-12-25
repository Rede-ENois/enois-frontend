import { useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useRouterState } from "@tanstack/react-router";

import { useWrappedPopupStore } from "@/stores/wrapped-popup.store";
import { texts } from "@/texts";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@rede-enois/design-system/ui";

import { wrappedApi } from "@/lib/api/wrapped";
import { useCurrentUser } from "@/lib/current-user";
import { hasSession } from "@/lib/require-auth";
import { deveAbrirPopupDoWrapped, fecharPopupDoWrapped } from "@/lib/wrapped-popup";
import { WRAPPED_ANO } from "@/lib/wrapped/wrapped-mapeamento";

/**
 * O convite ao Énóis Wrapped no perfil, montado no root ao lado do "O que há de novo".
 *
 * Em dezembro, para quem tem sessão, o perfil mostra um popup com o caminho para a retrospectiva do
 * ano (`/wrapped`, que mostra sempre o ano corrente). A pessoa fecha uma vez e ele não volta naquele navegador; em 1º de
 * janeiro a janela fecha sozinha. Quem não tem o que ver (retrospectiva sem atividade, fora da
 * janela do servidor) não recebe convite.
 *
 * A resposta vem da mesma rota da página, com chave de consulta própria (`logado` no lugar do
 * `pronto` dela): quem abre a retrospectiva pelo popup já chega com a resposta no cache, e o popup
 * some porque a tela do Wrapped não é uma das de convite.
 */
export function WrappedPopupGate() {
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const user = useCurrentUser();
  // O `/me` chega depois da sessão: enquanto ele não diz quem é, o popup espera.
  const logado = hasSession() && user.data != null;

  const consulta = useQuery({
    queryKey: ["wrapped", WRAPPED_ANO, logado],
    queryFn: () => wrappedApi.retrospectiva(WRAPPED_ANO),
    enabled: logado,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const [fechado, setFechado] = useState(false);

  const anoFechado = useWrappedPopupStore((estado) => estado.fechados.includes(WRAPPED_ANO));
  const abrir =
    !fechado &&
    !anoFechado &&
    deveAbrirPopupDoWrapped(pathname, WRAPPED_ANO, user.data, consulta.data);

  const fechar = () => {
    fecharPopupDoWrapped(WRAPPED_ANO);
    setFechado(true);
  };

  return (
    <Dialog
      open={abrir}
      onOpenChange={(vaiAbrir) => {
        if (vaiAbrir) return;
        // O X, o Esc e o clique fora contam como fechar: o popup não volta nesta visita.
        setFechado(true);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{texts.wrapped.popupTitulo}</DialogTitle>

          <DialogDescription>{texts.wrapped.popupTexto}</DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={fechar}>
            {texts.wrapped.popupDepois}
          </Button>

          <Button
            type="button"
            onClick={() => {
              fechar();
              void router.navigate({ to: "/wrapped" });
            }}
          >
            {texts.wrapped.popupAbrir}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
