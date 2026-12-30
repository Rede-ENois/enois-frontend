/** Eventos crus de uma conexão de transporte P2P, antes do handshake e da multiplexação. */
export type PeerTransportHandlers = {
  onIceCandidate: (candidate: string) => void;
  onOpen: () => void;
  onMessage: (text: string) => void;
  onClose: (reason: string) => void;
};
