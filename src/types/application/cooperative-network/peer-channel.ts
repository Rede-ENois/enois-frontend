/**
 * Canais lógicos multiplexados sobre a mesma conexão P2P autenticada. A allowlist é fechada:
 * dado de aplicação de um canal nunca é confundido com handshake nem com outro tipo de tráfego.
 */
export type PeerChannel = "control" | "execution" | "storage" | "discovery" | "continuity";
