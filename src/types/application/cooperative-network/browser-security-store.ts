import type { BrowserSecurityState } from "./browser-security-state";

/**
 * Porta de persistência do estado de segurança do nó BROWSER (etapa D).
 *
 * <p>Guarda a maior geração já concedida por escopo para bloquear rollback entre abas e o último
 * nonce usado por permissão para detecção local de replay. Chaveado pela conta dona.</p>
 */
export interface BrowserSecurityStore {
  load(ownerUserId: string): Promise<BrowserSecurityState | null>;
  save(state: BrowserSecurityState): Promise<void>;
  clear(ownerUserId: string): Promise<void>;
}
