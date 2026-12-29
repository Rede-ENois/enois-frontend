/** Estado de segurança local do dispositivo, persistido para bloquear rollback entre abas (etapa D). */
export type BrowserSecurityState = {
  /** Maior geração já concedida por (nodeId, scope), chaveada como "${nodeId}|${scope}". */
  lastGenerationByScope: Record<string, number>;
  /** Último nonce usado por permissão, para detecção de replay local. */
  lastUseNonceByPermission: Record<string, string>;
  updatedAt: string;
};
