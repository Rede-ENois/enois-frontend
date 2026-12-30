/**
 * Disponibilidade classificada de um dispositivo BROWSER, como o painel admin a recebe.
 *
 * Separada da capacidade declarada: ACTIVE é quem bateu coração dentro da janela de "vivo";
 * BACKGROUND é um nó ACTIVE sem heartbeat recente; OFFLINE é suspenso/quarentenado/sem sinal;
 * REVOKED é terminal.
 */
export type BrowserAdminAvailability = "ACTIVE" | "BACKGROUND" | "OFFLINE" | "REVOKED";
