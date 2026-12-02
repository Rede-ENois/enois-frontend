import { useQuery } from "@tanstack/react-query";

import { texts } from "@/texts";
import { useToast } from "@rede-enois/design-system/ui";

import { wrappedApi } from "@/lib/api";
import { useCurrentUser } from "@/lib/current-user";
import {
  anoDoWrapped,
  paraEstadoDaPagina,
  paraVitrine,
  retrospectivaDa,
  textoCompartilhado,
} from "@/lib/wrapped/wrapped-mapeamento";

import { WrappedTelas } from "./wrapped-telas";

/** A página do Wrapped: carrega a retrospectiva da própria sessão e compartilha o texto do card. */
export function WrappedContainer() {
  const user = useCurrentUser();
  const { toast } = useToast();
  const pronto = user.data != null;
  // O ano é relido a cada busca da consulta: a página aberta na virada do ano pega o ano novo.
  const consulta = useQuery({
    queryKey: ["wrapped", "atual", pronto],
    queryFn: () => wrappedApi.retrospectiva(anoDoWrapped()),
    enabled: pronto,
    staleTime: 5 * 60_000,
  });

  const estado = consulta.isError
    ? { kind: "error" as const, message: mensagem(consulta.error) }
    : paraEstadoDaPagina(consulta.data);

  const vitrine = paraVitrine(retrospectivaDa(consulta.data));

  const compartilhar = async () => {
    const texto = textoCompartilhado(vitrine, user.data?.name || user.data?.username || "");
    const copiou = await compartilharTexto(texto);
    // A cópia acontece dentro do clique: o `await` antes não é exigência do navegador, mas o aviso
    // só aparece quando de fato copiou — sem o fallback, a tela fica em silêncio.
    if (copiou) toast(texts.wrapped.shareCopied, "success");
  };

  return (
    <WrappedTelas
      estado={estado}
      vitrine={vitrine}
      nome={user.data?.name || user.data?.username || ""}
      onRetry={() => void consulta.refetch()}
      onShare={() => void compartilhar()}
    />
  );
}

function mensagem(erro: unknown): string {
  return erro instanceof Error ? erro.message : texts.wrapped.subtitle;
}

/**
 * O texto é o compartilhamento. A retrospectiva só existe para a conta da sessão (o backend não
 * serve a de outra pessoa), então `/wrapped` abre a retrospectiva de QUEM abre, não a de quem
 * compartilhou — link não é prova de nada aqui. Por isso o menu nativo e a cópia levam só o texto.
 */
/** Abriu o menu nativo ou copiou: `true` quando o texto saiu de algum jeito. */
async function compartilharTexto(texto: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: texts.wrapped.shareTitle, text: texto });
      return true;
    } catch {
      // A pessoa fechou o menu nativo: cai para a cópia, sem erro.
    }
  }
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Sem menu nativo e sem clipboard: a pessoa ainda pode copiar pela seleção do texto.
    return false;
  }
}
