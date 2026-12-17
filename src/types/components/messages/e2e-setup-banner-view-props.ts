/**
 * No teste o banner do DS é substituído: as props que importam são as que o APP entrega ao DS
 * (envio do link de redefinição e nota sobre o histórico), não as do formulário dele.
 */
export type E2eSetupBannerViewProps = {
  onRequestPasswordReset?: (email: string) => Promise<boolean>;
  passwordResetNote?: string;
  /** Redefine a senha que protege as mensagens sem pedir a antiga (o aparelho tem a privada). */
  onResetEncryptionPassword?: (newPassword: string) => Promise<boolean>;
};
