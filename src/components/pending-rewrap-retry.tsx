import { useEffect, useRef } from "react";

import { useIsAuthenticated } from "@/lib/use-auth";

/**
 * Retoma a recifragem das chaves que uma troca de senha deixou pela metade.
 *
 * Roda na primeira tela autenticada, com a sessão nova já aberta: reler no próprio login saía com
 * 401, porque a troca revoga a sessão de antes e a nova só existe depois. A senha nova é a que a
 * pessoa digitou no login (única cópia depois da troca); sem ela — redefinição por e-mail, aba
 * recarregada — a pendência espera a próxima troca ou a próxima entrada com senha. A criptografia
 * vem por import dinâmico para continuar fora do chunk inicial (ver `chat-dock-mount`).
 */
export function PendingRewrapRetry() {
  const authenticated = useIsAuthenticated();
  // Só enquanto a pendência responde "não": quando há o que retomar, o flag fica falso e a própria
  // marca decide se ainda vale tentar (falhou de novo = próxima entrada tenta outra vez).
  const semPendencia = useRef(false);

  useEffect(() => {
    if (!authenticated || semPendencia.current) return;
    void import("@/lib/e2e/key-manager").then(
      async ({ retomarRecifragemPendente, pendingRewrap }) => {
        // Só olha o IndexedDB quando há o que retomar: entrada comum não paga este custo.
        if (!(await pendingRewrap())) {
          semPendencia.current = true;
          return;
        }
        const { consumirSenhaDoLoginNova } = await import("@/lib/pending-rewrap");
        const senha = consumirSenhaDoLoginNova();
        if (senha) await retomarRecifragemPendente(senha);
      },
    );
  }, [authenticated]);

  return null;
}
