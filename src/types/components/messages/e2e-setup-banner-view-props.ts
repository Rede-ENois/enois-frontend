/**
 * No teste o banner do DS é substituído: a prop que importa é a que o APP entrega ao DS (a
 * redefinição da senha das mensagens), não as do formulário dele.
 */
export type E2eSetupBannerViewProps = {
  /** Redefine a senha que protege as mensagens sem pedir a antiga (o aparelho tem a privada). */
  onResetEncryptionPassword?: (newPassword: string) => Promise<boolean>;
};
