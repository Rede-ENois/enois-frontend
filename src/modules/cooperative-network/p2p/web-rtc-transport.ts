import type { PeerPath } from "@/types/application/cooperative-network/peer-path";
import type { PeerRole } from "@/types/application/cooperative-network/peer-role";
import type { PeerTransportConnection } from "@/types/application/cooperative-network/peer-transport-connection";
import type { PeerTransportFactory } from "@/types/application/cooperative-network/peer-transport-factory";
import type { PeerTransportHandlers } from "@/types/application/cooperative-network/peer-transport-handlers";
import type { RtcPeerConnectionFactory } from "@/types/application/cooperative-network/rtc-peer-connection-factory";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { envIceServers } from "./ice-config";

const DATA_CHANNEL_LABEL = "enois-p2p";

function parseDescription(raw: string, expected: "offer" | "answer"): RTCSessionDescriptionInit {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CooperativeNetworkError("WEBRTC_SIGNAL_INVALID", "Descrição SDP não é JSON válido.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new CooperativeNetworkError("WEBRTC_SIGNAL_INVALID", "Descrição SDP inválida.");
  }
  const record = parsed as Record<string, unknown>;
  if (record.type !== expected || typeof record.sdp !== "string" || record.sdp.length > 24 * 1024) {
    throw new CooperativeNetworkError("WEBRTC_SIGNAL_INVALID", "Descrição SDP fora do contrato.");
  }
  return { type: expected, sdp: record.sdp };
}

function parseCandidate(raw: string): RTCIceCandidateInit {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CooperativeNetworkError("WEBRTC_SIGNAL_INVALID", "Candidato ICE não é JSON válido.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new CooperativeNetworkError("WEBRTC_SIGNAL_INVALID", "Candidato ICE inválido.");
  }
  const record = parsed as Record<string, unknown>;
  if (
    typeof record.candidate !== "string" ||
    !record.candidate.startsWith("candidate:") ||
    record.candidate.length > 2048
  ) {
    throw new CooperativeNetworkError("WEBRTC_SIGNAL_INVALID", "Candidato ICE fora do contrato.");
  }
  const candidate: RTCIceCandidateInit = { candidate: record.candidate };
  if (typeof record.sdpMid === "string") candidate.sdpMid = record.sdpMid;
  if (typeof record.sdpMLineIndex === "number" && Number.isInteger(record.sdpMLineIndex)) {
    candidate.sdpMLineIndex = record.sdpMLineIndex;
  }
  if (typeof record.usernameFragment === "string") {
    candidate.usernameFragment = record.usernameFragment;
  }
  return candidate;
}

function serializeDescription(description: RTCSessionDescriptionInit | null): string {
  if (!description || typeof description.sdp !== "string") {
    throw new CooperativeNetworkError("WEBRTC_SIGNAL_INVALID", "SDP local indisponível.");
  }
  return JSON.stringify({ type: description.type, sdp: description.sdp });
}

function serializeCandidate(candidate: RTCIceCandidate): string {
  return JSON.stringify({
    candidate: candidate.candidate,
    sdpMid: candidate.sdpMid ?? null,
    sdpMLineIndex: candidate.sdpMLineIndex ?? null,
    usernameFragment: candidate.usernameFragment ?? null,
  });
}

/**
 * Extrai o caminho (direto × relay) do par de candidatos selecionado nas estatísticas do
 * `RTCPeerConnection`. Qualquer ponta `relay` (TURN) classifica a sessão como relay.
 */
export function classifySelectedPath(reports: Map<string, Record<string, unknown>>): PeerPath {
  let selected: Record<string, unknown> | null = null;
  for (const report of reports.values()) {
    if (report.type !== "transport" || typeof report.selectedCandidatePairId !== "string") {
      continue;
    }
    const pair = reports.get(report.selectedCandidatePairId);
    if (pair?.type === "candidate-pair") selected = pair;
  }
  if (!selected) {
    for (const report of reports.values()) {
      if (report.type !== "candidate-pair" || report.state !== "succeeded") continue;
      if (!selected || report.nominated === true) selected = report;
    }
  }
  if (!selected) return "unknown";
  const local =
    typeof selected.localCandidateId === "string"
      ? reports.get(selected.localCandidateId)
      : undefined;
  const remote =
    typeof selected.remoteCandidateId === "string"
      ? reports.get(selected.remoteCandidateId)
      : undefined;
  if (local?.candidateType === "relay" || remote?.candidateType === "relay") return "relay";
  if (local && remote) return "direct";
  return "unknown";
}

class WebRtcConnection implements PeerTransportConnection {
  private readonly pc: RTCPeerConnection;
  private channel: RTCDataChannel | null = null;
  private handlers: PeerTransportHandlers | null = null;
  private closed = false;
  private openNotified = false;
  private closeNotified = false;

  constructor(pc: RTCPeerConnection, role: PeerRole) {
    this.pc = pc;
    pc.onicecandidate = (event) => {
      if (this.closed || !event.candidate?.candidate) return;
      this.handlers?.onIceCandidate(serializeCandidate(event.candidate));
    };
    pc.onconnectionstatechange = () => {
      if (this.closed) return;
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        this.notifyClose(`connection-${pc.connectionState}`);
      }
    };
    if (role === "initiator") {
      const channel = pc.createDataChannel(DATA_CHANNEL_LABEL, { ordered: true });
      this.attachChannel(channel);
    } else {
      pc.ondatachannel = (event) => {
        if (this.closed) return;
        this.attachChannel(event.channel);
      };
    }
  }

  setHandlers(handlers: PeerTransportHandlers): void {
    this.handlers = handlers;
  }

  async createOffer(): Promise<string> {
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    return serializeDescription(this.pc.localDescription ?? offer);
  }

  async acceptOffer(offer: string): Promise<string> {
    await this.pc.setRemoteDescription(parseDescription(offer, "offer"));
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    return serializeDescription(this.pc.localDescription ?? answer);
  }

  async acceptAnswer(answer: string): Promise<void> {
    await this.pc.setRemoteDescription(parseDescription(answer, "answer"));
  }

  async addIceCandidate(candidate: string): Promise<void> {
    await this.pc.addIceCandidate(parseCandidate(candidate));
  }

  send(text: string): boolean {
    if (this.closed || !this.channel || this.channel.readyState !== "open") return false;
    try {
      this.channel.send(text);
      return true;
    } catch {
      return false;
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    try {
      this.channel?.close();
    } catch {
      // Fechar um canal já fechado não muda o resultado do encerramento local.
    }
    try {
      this.pc.close();
    } catch {
      // idem para a conexão.
    }
  }

  async getPath(): Promise<PeerPath> {
    try {
      const stats = await this.pc.getStats();
      const reports = new Map<string, Record<string, unknown>>();
      stats.forEach((report) => {
        const record = report as unknown as Record<string, unknown>;
        const id = record.id;
        if (typeof id === "string") reports.set(id, record);
      });
      return classifySelectedPath(reports);
    } catch {
      return "unknown";
    }
  }

  private attachChannel(channel: RTCDataChannel): void {
    this.channel = channel;
    channel.onopen = () => {
      if (this.closed || this.openNotified) return;
      this.openNotified = true;
      this.handlers?.onOpen();
    };
    channel.onmessage = (event: MessageEvent) => {
      if (this.closed) return;
      if (typeof event.data !== "string") {
        this.notifyClose("binary-frame-rejected");
        return;
      }
      this.handlers?.onMessage(event.data);
    };
    channel.onclose = () => {
      if (!this.closed) this.notifyClose("channel-closed");
    };
    if (channel.readyState === "open" && !this.openNotified) {
      this.openNotified = true;
      const handlers = this.handlers;
      if (handlers) queueMicrotask(() => handlers.onOpen());
    }
  }

  private notifyClose(reason: string): void {
    if (this.closeNotified) return;
    this.closeNotified = true;
    this.closed = true;
    const handlers = this.handlers;
    try {
      this.channel?.close();
    } catch {
      // O canal já pode estar fechado quando o navegador reporta a queda.
    }
    try {
      this.pc.close();
    } catch {
      // idem para a conexão; o aviso de fechamento ainda precisa sair.
    }
    handlers?.onClose(reason);
  }
}

/**
 * Fábrica WebRTC real: Data Channel confiável e ordenado por sessão, ICE com STUN/TURN
 * configuráveis e leitura de caminho direto × relay por `getStats()`.
 */
export class WebRtcPeerTransportFactory implements PeerTransportFactory {
  readonly supported: boolean;
  private readonly rtc: RtcPeerConnectionFactory | null;
  private readonly iceServers: RTCIceServer[];

  constructor(
    options: { rtc?: RtcPeerConnectionFactory | null; iceServers?: RTCIceServer[] } = {},
  ) {
    if (options.rtc !== undefined) {
      this.rtc = options.rtc;
    } else {
      const globalRtc = (
        globalThis as { RTCPeerConnection?: new (config: RTCConfiguration) => RTCPeerConnection }
      ).RTCPeerConnection;
      this.rtc = typeof globalRtc === "function" ? (config) => new globalRtc(config) : null;
    }
    this.supported = this.rtc !== null;
    this.iceServers = options.iceServers ?? envIceServers();
  }

  create(input: {
    remoteNodeId: string;
    sessionId: string;
    role: PeerRole;
  }): PeerTransportConnection {
    if (!this.rtc) {
      throw new CooperativeNetworkError(
        "WEBRTC_UNSUPPORTED",
        "Este navegador não oferece RTCPeerConnection para conexões P2P.",
      );
    }
    const pc = this.rtc({ iceServers: this.iceServers });
    return new WebRtcConnection(pc, input.role);
  }

  /** Configuração ICE efetiva (para diagnóstico/testes; não contém segredo de dispositivo). */
  getIceServers(): RTCIceServer[] {
    return this.iceServers.map((server) => ({ ...server }));
  }
}

export function createWebRtcTransportFactory(options?: {
  rtc?: RtcPeerConnectionFactory | null;
  iceServers?: RTCIceServer[];
}): WebRtcPeerTransportFactory {
  return new WebRtcPeerTransportFactory(options);
}
