import { useEffect } from "react";

import {
  EVENTO_ENTRADA,
  consumirSenhaDoLoginNova,
  descartarSenhaDoLoginNova,
} from "@/lib/pending-rewrap";
import { isAuthenticated, useIsAuthenticated } from "@/lib/use-auth";

/**
 * Retoma a recifragem das chaves que uma troca de senha deixou pela metade.
 *
 * Roda com a sessão nova já aberta: reler no próprio login saía com 401, porque a troca revoga a
 * sessão de antes e a nova só existe depois. A senha nova é a que a pessoa guardou no diálogo da
 * troca (sessão da aba) ou digitou no login; sem ela — redefinição por e-mail, aba recarregada num
 * aparelho sem a senha — a pendência espera a próxima troca ou a próxima entrada com senha.
 *
 * Duas portas disparam a tentativa: a montagem com a sessão já aberta (reload) e o
 * `EVENTO_ENTRADA` que `storeSession` dispara ao logar no mesmo documento (sem reload a pista de
 * sessão não muda sozinha). Cada tentativa é independente: falhar deixa a marca no IndexedDB para
 * a próxima entrada tentar outra vez. A criptografia vem por import dinâmico para continuar fora do
 * chunk inicial (ver `chat-dock-mount`).
 */
export function PendingRewrapRetry() {
  const authenticated = useIsAuthenticated();

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;

    const tentar = async () => {
      // A sessão é relida na hora da tentativa: o efeito que assina a entrada também vale para o
      // visitante, e é o login (a pista de sessão) que decide se há o que reenviar.
      if (!isAuthenticated()) return;
      const { retomarRecifragemPendente, pendingRewrap } = await import("@/lib/e2e/key-manager");
      // Só olha o IndexedDB quando há o que retomar: entrada comum não paga este custo.
      if (cancelled || !(await pendingRewrap())) return;
      const senha = consumirSenhaDoLoginNova();
      if (!senha) return;
      if (await retomarRecifragemPendente(senha)) descartarSenhaDoLoginNova();
    };

    const naEntrada = () => void tentar();
    window.addEventListener(EVENTO_ENTRADA, naEntrada);
    if (authenticated) void tentar();

    return () => {
      cancelled = true;
      window.removeEventListener(EVENTO_ENTRADA, naEntrada);
    };
  }, [authenticated]);

  return null;
}
