/**
 * Credencial bearer curta de um dispositivo BROWSER. O token em claro só existe no cliente e na
 * resposta que o emitiu; o banco guarda apenas o hash SHA-256.
 */
export type BrowserCredential = {
  token: string;
  prefix: string;
  expiresAt: string;
};
