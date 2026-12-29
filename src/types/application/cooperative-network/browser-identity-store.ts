import type { BrowserDeviceIdentity } from "./browser-device-identity";

/**
 * Guarda local da identidade do dispositivo, chaveada pela conta dona.
 *
 * <p>A chave é por conta para que outra pessoa que entre no mesmo navegador não retome o
 * dispositivo nem a credencial de quem saiu.</p>
 */
export interface BrowserIdentityStore {
  load(ownerUserId: string): Promise<BrowserDeviceIdentity | null>;
  save(identity: BrowserDeviceIdentity): Promise<void>;
  clear(ownerUserId: string): Promise<void>;
}
