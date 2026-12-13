/** O que o banner de chaves mostra e devolve ao montar (o chat esconde o banner ao concluir). */
export type E2eSetupBannerProps = {
  hasPassword: boolean;
  onSetupComplete: () => void;
};
