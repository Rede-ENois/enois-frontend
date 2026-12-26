/** Cabeçalho do painel de moderação: qual papel a pessoa tem agora e o resumo da fila. */
export type ModeratorPanelHeaderProps = {
  admin: boolean;
  moderator: boolean;
  /** Resumo da fila do dia (pendências); vazio enquanto carrega ou se a leitura falhou. */
  pendingLabel?: string | null;
};
