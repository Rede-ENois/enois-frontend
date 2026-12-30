import type { PeerPath } from "@/types/application/cooperative-network/peer-path";
import type { PeerRole } from "@/types/application/cooperative-network/peer-role";
import type { PeerTransportConnection } from "@/types/application/cooperative-network/peer-transport-connection";
import type { PeerTransportFactory } from "@/types/application/cooperative-network/peer-transport-factory";
import type { PeerTransportHandlers } from "@/types/application/cooperative-network/peer-transport-handlers";

function parseFakeSignal(raw: string, expected: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Sinal falso inválido.");
  }
  const record = parsed as { kind?: unknown; sessionId?: unknown };
  if (!record || record.kind !== expected || typeof record.sessionId !== "string") {
    throw new Error("Sinal falso fora do contrato.");
  }
}

/**
 * Hub de transporte P2P em memória para testes do runtime: troca oferta/resposta/ICE por JSON
 * (como o Control Plane faria), abre o "Data Channel" dos dois lados e permite forçar caminho
 * relay ou queda de conexão. Não é usado em produção.
 */
export class FakePeerHub {
  path: PeerPath = "direct";
  private readonly offers = new Map<string, FakePeerConnection>();
  private readonly answers = new Map<string, FakePeerConnection>();
  private readonly connections = new Set<FakePeerConnection>();
  private sessionSequence = 0;

  createFactory(): PeerTransportFactory {
    return {
      supported: true,
      create: (input) => {
        const connection = new FakePeerConnection(this, input.sessionId, input.role);
        this.connections.add(connection);
        return connection;
      },
    };
  }

  unsupportedFactory(): PeerTransportFactory {
    return {
      supported: false,
      create: () => {
        throw new Error("Transporte indisponível.");
      },
    };
  }

  createOffer(connection: FakePeerConnection, sessionId: string): string {
    this.offers.set(sessionId, connection);
    this.pair(sessionId);
    this.sessionSequence += 1;
    return JSON.stringify({ kind: "fake-offer", sessionId });
  }

  acceptOffer(connection: FakePeerConnection, sessionId: string, raw: string): string {
    parseFakeSignal(raw, "fake-offer");
    this.answers.set(sessionId, connection);
    this.pair(sessionId);
    return JSON.stringify({ kind: "fake-answer", sessionId, sequence: this.sessionSequence });
  }

  acceptAnswer(connection: FakePeerConnection, raw: string): void {
    parseFakeSignal(raw, "fake-answer");
    connection.markRemoteDescription();
    this.maybeOpen(connection);
  }

  private pair(sessionId: string): void {
    const offer = this.offers.get(sessionId);
    const answer = this.answers.get(sessionId);
    if (!offer || !answer) return;
    offer.attachPartner(answer);
    answer.attachPartner(offer);
  }

  maybeOpen(connection: FakePeerConnection): void {
    const partner = connection.getPartner();
    if (!partner) return;
    if (!connection.readyToOpen() || !partner.readyToOpen()) return;
    connection.openChannel();
    partner.openChannel();
  }

  remove(connection: FakePeerConnection): void {
    this.connections.delete(connection);
    for (const [sessionId, candidate] of this.offers) {
      if (candidate === connection) this.offers.delete(sessionId);
    }
    for (const [sessionId, candidate] of this.answers) {
      if (candidate === connection) this.answers.delete(sessionId);
    }
  }

  /** Simula queda de rede dos dois lados de todas as conexões ativas. */
  dropConnections(): void {
    for (const connection of [...this.connections]) {
      connection.forceDrop("network-drop");
    }
  }

  activeConnections(): number {
    let count = 0;
    for (const connection of this.connections) {
      if (connection.isOpen()) count += 1;
    }
    return count;
  }
}

export class FakePeerConnection implements PeerTransportConnection {
  private readonly hub: FakePeerHub;
  private readonly sessionId: string;
  private readonly role: PeerRole;
  private handlers: PeerTransportHandlers | null = null;
  private partner: FakePeerConnection | null = null;
  private localDescriptionSet = false;
  private remoteDescriptionSet = false;
  private channelOpen = false;
  private closed = false;
  private forceClosed = false;
  private sentCount = 0;

  constructor(hub: FakePeerHub, sessionId: string, role: PeerRole) {
    this.hub = hub;
    this.sessionId = sessionId;
    this.role = role;
  }

  setHandlers(handlers: PeerTransportHandlers): void {
    this.handlers = handlers;
  }

  async createOffer(): Promise<string> {
    this.localDescriptionSet = true;
    this.emitIce();
    return this.hub.createOffer(this, this.sessionId);
  }

  async acceptOffer(offer: string): Promise<string> {
    this.remoteDescriptionSet = true;
    this.localDescriptionSet = true;
    this.emitIce();
    return this.hub.acceptOffer(this, this.sessionId, offer);
  }

  async acceptAnswer(answer: string): Promise<void> {
    this.hub.acceptAnswer(this, answer);
  }

  async addIceCandidate(candidate: string): Promise<void> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(candidate);
    } catch {
      throw new Error("Candidato falso inválido.");
    }
    const record = parsed as { candidate?: unknown };
    if (typeof record?.candidate !== "string" || !record.candidate.startsWith("candidate:")) {
      throw new Error("Candidato falso inválido.");
    }
  }

  send(text: string): boolean {
    const partner = this.partner;
    if (this.closed || !this.channelOpen || !partner || partner.closed || !partner.channelOpen) {
      return false;
    }
    if (typeof text !== "string") return false;
    this.sentCount += 1;
    Promise.resolve().then(() => {
      if (partner.closed || !partner.channelOpen) return;
      partner.handlers?.onMessage(text);
    });
    return true;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.channelOpen = false;
    const partner = this.partner;
    this.hub.remove(this);
    if (partner && !partner.closed) {
      partner.channelOpen = false;
      Promise.resolve().then(() => {
        if (!partner.closed && !partner.forceClosed) partner.handlers?.onClose("remote-closed");
      });
    }
  }

  async getPath(): Promise<PeerPath> {
    return this.hub.path;
  }

  getPartner(): FakePeerConnection | null {
    return this.partner;
  }

  attachPartner(partner: FakePeerConnection): void {
    this.partner = partner;
  }

  markRemoteDescription(): void {
    this.remoteDescriptionSet = true;
  }

  readyToOpen(): boolean {
    return (
      this.localDescriptionSet && this.remoteDescriptionSet && !this.channelOpen && !this.closed
    );
  }

  openChannel(): void {
    if (this.closed || this.channelOpen) return;
    this.channelOpen = true;
    const handlers = this.handlers;
    Promise.resolve().then(() => {
      if (this.closed || !this.channelOpen) return;
      handlers?.onOpen();
    });
  }

  isOpen(): boolean {
    return this.channelOpen && !this.closed;
  }

  sentMessages(): number {
    return this.sentCount;
  }

  roleOf(): PeerRole {
    return this.role;
  }

  /** Queda abrupta: avisa o dono sem simular fechamento gracioso do outro lado. */
  forceDrop(reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.channelOpen = false;
    this.forceClosed = true;
    this.hub.remove(this);
    const handlers = this.handlers;
    Promise.resolve().then(() => handlers?.onClose(reason));
  }

  private emitIce(): void {
    this.handlers?.onIceCandidate(
      JSON.stringify({ candidate: "candidate:fake 1 udp 1 127.0.0.1 9 typ host" }),
    );
  }
}
