import { useState } from "react";

import { useQuery } from "@tanstack/react-query";

import {
  chavePublicaDaConta,
  descartarEnvelopeDaRecifragem,
  guardarEnvelopeDaRecifragem,
} from "@/stores/senha-recifragem.store";
import { texts } from "@/texts";
import type { ChangePasswordDialogProps } from "@/types/components/account/change-password-dialog-props";
import {
  ChangePasswordDialog as ChangePasswordDialogView,
  type ChangePasswordValues,
} from "@rede-enois/design-system/domain";

import { ApiError, authApi, clearSession } from "@/lib/api";

/**
 * Aviso na URL do login quando as chaves das mensagens não foram recifradas inteiras:
 * `chaves` = nada confirmado como recifrado; `chaves-parciais` = a ativa sim, o histórico não.
 */
export const AVISO_CHAVES = "chaves";
export const AVISO_CHAVES_PARCIAIS = "chaves-parciais";

/**
 * Troca de senha — e, para quem entrou por login social, a CRIAÇÃO da primeira.
 *
 * Quem veio do Google/LinkedIn nunca definiu senha: a conta nasce com um hash aleatório que
 * ninguém conhece. Para essas contas o diálogo não pede a senha atual (não existe), e sim cria a
 * primeira — sem isso a pessoa ficava presa: o segundo fator manda "defina uma senha" e a troca
 * pedia uma senha que nunca existiu.
 */
export function ChangePasswordDialog({ open, onOpenChange }: ChangePasswordDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // O dado já está em cache no app (/auth/me). Sem ele (falha de rede), vale o comportamento
  // antigo: pedir a senha atual. Nunca esconder o campo de quem tem senha.
  const { data: authUser, isPending } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => authApi.me(),
    enabled: open,
  });
  const hasPassword = authUser?.hasPassword ?? true;

  const submit = async (values: ChangePasswordValues) => {
    setError(null);
    setSaving(true);
    // A senha fecha o envelope das chaves das mensagens no servidor. A troca de senha revoga a
    // sessão, então a recifragem TEM de vir antes: depois do POST a sessão já morreu e o envio
    // das chaves voltaria 401, deixando a cópia do servidor na senha antiga — o login com a
    // senha nova pedia "configurar" de novo e o aparelho novo não abria o passado. A privada em
    // claro neste aparelho basta para recifrar: a senha atual não é pedida de novo.
    let aviso: typeof AVISO_CHAVES | typeof AVISO_CHAVES_PARCIAIS | null = null;
    // O par ativo da conta no aparelho: a pública sela o envelope do relogin e a privada abre-o
    // depois. Lido antes da troca, enquanto este ainda é o par que o servidor considera ativo.
    let chaveDeAbertura: CryptoKey | null = null;
    try {
      if (hasPassword) {
        const { reencryptAllAndUpload, RecifragemParcialError } =
          await import("@/lib/e2e/key-manager");
        try {
          await reencryptAllAndUpload(values.newPassword);
        } catch (err) {
          // Falhar aqui (rede, servidor) não some em silêncio: a senha é trocada de qualquer
          // forma — nunca prender a pessoa numa senha que ela está tentando abandonar. Nada
          // disso é tudo-ou-nada: o login retoma o envio pendente, e se a ativa chegou a ser
          // recifrada, as mensagens de agora já abrem com a senha nova.
          aviso =
            err instanceof RecifragemParcialError && err.ativaRecifrada
              ? AVISO_CHAVES_PARCIAIS
              : AVISO_CHAVES;
          // A privada da sessão ATUAL abre o que a retomada vai precisar — o envio acima pode ter
          // passado a privada local para a senha nova, e a retomada seguinte reenvia a partir do
          // servidor, que ainda abre com esta.
          chaveDeAbertura = await chavePublicaDaConta().catch(() => null);
        }
      }
      if (!hasPassword) {
        // Conta social sem senha: o keypair é criado antes da troca, com a senha nova, e o
        // servidor já tem tudo cifrado com ela — o mesmo que a ativação do banner faz.
        const { ativarE2eComNovaSenha } = await import("@/lib/e2e/ativar-e2e");
        await ativarE2eComNovaSenha(values.newPassword);
        chaveDeAbertura = await chavePublicaDaConta().catch(() => null);
      }
      await authApi.changePassword(values);
      if (aviso) {
        // A conclusão pendente só é aceita com a sessão nova, e fechá-la precisa da senha nova:
        // nada dela fica em claro. O envelope é selado para a pública do par ativo lido ANTES da
        // troca (o mesmo que o servidor vai passar a cobrir) e só a privada dele abre o relogin.
        const { registrarRecifragemPendente } = await import("@/lib/e2e/key-manager");
        await registrarRecifragemPendente();
        if (chaveDeAbertura) {
          await guardarEnvelopeDaRecifragem(values.newPassword, chaveDeAbertura);
        }
      } else {
        descartarEnvelopeDaRecifragem();
      }
      // O backend revoga todas as sessoes ao trocar a senha: e preciso entrar de novo. A mensagem
      // é lida DEPOIS de sair: o aviso fica no login e não se perde com o recarregamento.
      clearSession();
      window.location.href = aviso ? `/entrar?tab=login&aviso=${aviso}` : "/entrar?tab=login";
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : hasPassword
            ? texts.account.changePassword.error
            : texts.account.changePassword.errorCreate,
      );
      setSaving(false);
    }
  };

  return (
    <ChangePasswordDialogView
      open={open}
      onOpenChange={onOpenChange}
      loading={isPending}
      hasPassword={hasPassword}
      onSubmit={(values) => void submit(values)}
      pending={saving}
      error={error}
      onReset={() => {
        setError(null);
        setSaving(false);
      }}
    />
  );
}
