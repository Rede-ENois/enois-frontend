import { useEffect } from "react";

import { EVENTO_ENTRADA } from "@/lib/pending-rewrap";
import { isAuthenticated, useIsAuthenticated } from "@/lib/use-auth";

/**
 * Retoma a recifragem das chaves que uma troca (ou redefinição) de senha deixou pela metade.
 *
 * Roda com a sessão nova já aberta: reler no próprio login saía com 401, porque a troca revoga a
 * sessão de antes e a nova só existe depois. A senha nova não fica em claro na aba: o diálogo da
 * troca ou a tela de redefinição deixaram só o envelope selado para a pública do par ativo
 * (`stores/senha-recifragem.store`). Aqui a privada da sessão NOVA o abre e a recifragem segue com
 * a senha em claro só na memória desta função. Sem chave local neste aparelho (outro dispositivo que não fez a troca) o
 * envelope não abre e a pendência espera a próxima entrada com a chave certa; a marca e o aviso
 * continuam como a troca deixou.
 *
 * Duas portas disparam a tentativa: a montagem com a sessão já aberta (reload de uma tela
 * autenticada) e o `EVENTO_ENTRADA` que `storeSession` dispara ao logar no mesmo documento. Falhar
 * deixa a marca no IndexedDB para a próxima entrada tentar outra vez.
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
      const { envelopeGuardado } = await import("@/stores/senha-recifragem.store");
      // Só abre o envelope (ou o IndexedDB) quando há o que retomar.
      if (!envelopeGuardado()) return;
      const { retomarRecifragemPendente, chaveLocalDaRecifragem } =
        await import("@/lib/e2e/key-manager");
      const privada = await chaveLocalDaRecifragem();
      if (cancelled || !privada) return;
      const { abrirEnvelopeDaRecifragem, descartarEnvelopeDaRecifragem } =
        await import("@/stores/senha-recifragem.store");
      const { importPrivateKey } = await import("@/lib/e2e/crypto");
      // O envelope não abre em qualquer sessão: só a privada desta conta o desfaz.
      const senha = await abrirEnvelopeDaRecifragem(await importPrivateKey(privada));
      if (cancelled || !senha) return;
      if (await retomarRecifragemPendente(senha)) descartarEnvelopeDaRecifragem();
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
