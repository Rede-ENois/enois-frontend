import type { PeerPath } from "./peer-path";
import type { PeerTransportHandlers } from "./peer-transport-handlers";

/**
 * Conexão de transporte substituível (WebRTC Data Channel em produção, em memória nos testes).
 *
 * <p>Só trafega texto opaco: a sessão P2P é quem faz handshake, valida e multiplexa. Ofertas,
 * respostas e candidatos ICE são strings JSON opacas para a sessão, que as repassa ao Control
 * Plane sem interpretar.</p>
 */
export interface PeerTransportConnection {
  setHandlers(handlers: PeerTransportHandlers): void;
  createOffer(): Promise<string>;
  acceptOffer(offer: string): Promise<string>;
  acceptAnswer(answer: string): Promise<void>;
  addIceCandidate(candidate: string): Promise<void>;
  send(text: string): boolean;
  close(): void;
  getPath(): Promise<PeerPath>;
}
