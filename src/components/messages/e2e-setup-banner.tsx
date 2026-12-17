import { texts } from "@/texts";
import type { E2eSetupBannerProps } from "@/types/components/messages/e2e-setup-banner-props";
import { E2eSetupBanner as E2eSetupBannerView } from "@rede-enois/design-system/domain";

import { authApi } from "@/lib/api";
import { ativarE2eComNovaSenha } from "@/lib/e2e/ativar-e2e";
import {
  generateAndUpload,
  redefinirSenhaDaCriptografia,
  restoreFromBackup,
  serverHasKeypair,
} from "@/lib/e2e/key-manager";

/**
 * Banner no topo do chat quando E2E não está configurado.
 * - Usuário com senha: pede a senha pra gerar/restaurar keypair.
 * - Usuário OAuth sem senha: pede pra definir uma senha primeiro.
 *
 * Se o servidor ja tem keypair, so tenta restaurar — NUNCA gera novo por cima. Gerar novo
 * destruiria as conversation keys cifradas com o keypair anterior e as mensagens antigas
 * ficariam como "Mensagem Cifrada" pra sempre.
 *
 * "Esqueci minha senha": sem esse caminho o banner listava, como única saída, "redefinir não abre
 * as mensagens antigas" — quem esqueceu a senha ficava sem jeito de entrar. O formulário de
 * redefinição e o link moram no DS; aqui só entram o envio e a nota sobre o histórico.
 *
 * "Esqueceu a senha das mensagens?": redefinir a senha do login devolve só o histórico deste
 * aparelho (a chave local não é recifrada por esse caminho); num aparelho novo as conversas
 * antigas continuam fechadas. Esse link redefine a senha DA CRIPTOGRAFIA, sem a antiga, porque a
 * privada deste aparelho está em claro aqui — o DS só desenha o formulário.
 */
export function E2eSetupBanner({ hasPassword, onSetupComplete }: E2eSetupBannerProps) {
  const finish = () => {
    onSetupComplete();
    return true;
  };

  const setupWithPassword = async (password: string): Promise<boolean> => {
    const hasServer = await serverHasKeypair();
    if (hasServer) {
      // Servidor tem keypair: restaura. Se falhar, a senha ta errada — nao gera novo.
      return restoreFromBackup(password).then(finish, () => false);
    }
    // Servidor nao tem keypair: primeiro setup de verdade.
    return generateAndUpload(password).then(finish, () => false);
  };

  return (
    <E2eSetupBannerView
      hasPassword={hasPassword}
      onSetupWithPassword={setupWithPassword}
      onDefinePassword={(newPassword) =>
        // A ordem (keypair ANTES da senha) mora em `ativar-e2e.ts`: trocar a senha encerra a
        // sessão, e o upload do keypair depois sairia com 401.
        ativarE2eComNovaSenha(newPassword).then(finish, () => false)
      }
      onRequestPasswordReset={(email) =>
        authApi.forgotPassword(email).then(
          () => true,
          () => false,
        )
      }
      passwordResetNote={texts.messages.forgotPasswordNote}
      onResetEncryptionPassword={redefinirSenhaDaCriptografia}
    />
  );
}
