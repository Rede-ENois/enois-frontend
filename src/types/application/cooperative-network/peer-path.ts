/**
 * Caminho escolhido pelo ICE para o par selecionado: direto (host/srflx/prflx) ou relay (TURN).
 * `unknown` aparece antes da primeira leitura de estatísticas ou quando o navegador não informa.
 */
export type PeerPath = "direct" | "relay" | "unknown";
