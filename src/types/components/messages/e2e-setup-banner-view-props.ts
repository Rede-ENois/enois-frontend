/**
 * No teste o banner do DS é substituído: as props que importam são as que o APP entrega ao DS
 * (envio do link de redefinição e nota sobre o histórico), não as do formulário dele.
 */
export type E2eSetupBannerViewProps = {
  onRequestPasswordReset?: (email: string) => Promise<boolean>;
  passwordResetNote?: string;
};
