import { useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { ChangePasswordDialogProps } from "@/types/components/account/change-password-dialog-props";
import {
  ChangePasswordDialog as ChangePasswordDialogView,
  type ChangePasswordValues,
} from "@rede-enois/design-system/domain";

import { ApiError, authApi, clearSession } from "@/lib/api";

/** Chave do aviso na URL do login quando as chaves não puderam ser recifradas (abaixo). */
export const AVISO_CHAVES = "chaves";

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
    let failed = false;
    try {
      if (hasPassword) {
        const { reencryptAllAndUpload } = await import("@/lib/e2e/key-manager");
        try {
          await reencryptAllAndUpload(values.newPassword);
        } catch {
          // Sem chaves neste aparelho não há o que recifrar. Com chaves, falhar aqui (rede,
          // servidor) não some em silêncio: a senha é trocada de qualquer forma (nunca prender a
          // pessoa numa senha que ela está tentando abandonar), e a pessoa é avisada de que o
          // chat vai pedir a senha nova num aparelho novo antes de reconfigurar.
          failed = true;
        }
      }
      await authApi.changePassword(values);
      // O backend revoga todas as sessoes ao trocar a senha: e preciso entrar de novo. A mensagem
      // é lida DEPOIS de sair: o aviso fica no login e não se perde com o recarregamento.
      clearSession();
      window.location.href = failed
        ? `/entrar?tab=login&aviso=${AVISO_CHAVES}`
        : "/entrar?tab=login";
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
