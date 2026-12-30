import type { PeerTransportHandlers } from "@/types/application/cooperative-network/peer-transport-handlers";
import { describe, expect, it } from "vitest";

import { configuredIceServers, parseIceServers } from "./ice-config";
import { WebRtcPeerTransportFactory, classifySelectedPath } from "./web-rtc-transport";

class FakeChannel {
  readonly label: string;
  readonly ordered: boolean;
  readyState: "connecting" | "open" | "closed" = "connecting";
  sent: string[] = [];
  onopen: ((event: Event) => unknown) | null = null;
  onmessage: ((event: MessageEvent) => unknown) | null = null;
  onclose: ((event: Event) => unknown) | null = null;

  constructor(label: string, ordered: boolean) {
    this.label = label;
    this.ordered = ordered;
  }

  send(text: string): void {
    if (this.readyState !== "open") throw new Error("canal fechado");
    this.sent.push(text);
  }

  close(): void {
    this.readyState = "closed";
  }

  triggerOpen(): void {
    this.readyState = "open";
    this.onopen?.({} as Event);
  }

  triggerMessage(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent);
  }

  triggerClose(): void {
    this.readyState = "closed";
    this.onclose?.({} as Event);
  }
}

class FakeRtcPeer {
  onicecandidate: ((event: { candidate: RTCIceCandidate | null }) => void) | null = null;
  ondatachannel: ((event: { channel: RTCDataChannel }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  connectionState: RTCPeerConnectionState = "new";
  localDescription: { type: RTCSdpType; sdp: string } | null = null;
  remoteDescription: { type: RTCSdpType; sdp: string } | null = null;
  channels: FakeChannel[] = [];
  channelOptions: RTCDataChannelInit | undefined;
  candidates: RTCIceCandidateInit[] = [];
  closed = false;
  private stats = new Map<string, Record<string, unknown>>();

  createDataChannel(label: string, options?: RTCDataChannelInit): RTCDataChannel {
    this.channelOptions = options;
    const channel = new FakeChannel(label, options?.ordered !== false);
    this.channels.push(channel);
    return channel as unknown as RTCDataChannel;
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    return { type: "offer", sdp: "v=0 offer" };
  }

  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return { type: "answer", sdp: "v=0 answer" };
  }

  async setLocalDescription(description: RTCSessionDescriptionInit): Promise<void> {
    this.localDescription = {
      type: description.type as RTCSdpType,
      sdp: description.sdp ?? "",
    };
    this.onicecandidate?.({
      candidate: {
        candidate: "candidate:1 1 udp 1 127.0.0.1 9 typ host",
        sdpMid: "0",
        sdpMLineIndex: 0,
        usernameFragment: "ufrag",
      } as unknown as RTCIceCandidate,
    });
    this.onicecandidate?.({ candidate: null });
  }

  async setRemoteDescription(description: RTCSessionDescriptionInit): Promise<void> {
    this.remoteDescription = {
      type: description.type as RTCSdpType,
      sdp: description.sdp ?? "",
    };
  }

  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    this.candidates.push(candidate);
  }

  close(): void {
    this.closed = true;
    this.connectionState = "closed";
  }

  async getStats(): Promise<RTCStatsReport> {
    return this.stats as unknown as RTCStatsReport;
  }

  setStats(entries: Array<Record<string, unknown>>): void {
    this.stats = new Map();
    for (const entry of entries) {
      this.stats.set(String(entry.id), entry);
    }
  }

  simulateIncomingChannel(channel: FakeChannel): void {
    this.ondatachannel?.({ channel: channel as unknown as RTCDataChannel });
  }

  setConnectionState(state: RTCPeerConnectionState): void {
    this.connectionState = state;
    this.onconnectionstatechange?.();
  }
}

function handlers(): PeerTransportHandlers & {
  ice: string[];
  messages: string[];
  open: number;
  close: string[];
} {
  const ice: string[] = [];
  const messages: string[] = [];
  const close: string[] = [];
  const state = {
    ice,
    messages,
    open: 0,
    close,
    onIceCandidate: (candidate: string) => {
      ice.push(candidate);
    },
    onOpen: () => {
      state.open += 1;
    },
    onMessage: (text: string) => {
      messages.push(text);
    },
    onClose: (reason: string) => {
      close.push(reason);
    },
  };
  return state;
}

describe("configuração ICE", () => {
  it("aceita STUN/TURN com credencial e recusa configuração malformada ou esquema estranho", () => {
    const servers = parseIceServers(
      JSON.stringify([
        { urls: "stun:stun.example.org:3478" },
        {
          urls: ["turn:turn.example.org:3478?transport=udp", "turns:turn.example.org:5349"],
          username: "user",
          credential: "secret",
        },
      ]),
    );
    expect(servers).toHaveLength(2);
    expect(servers[1]).toMatchObject({ username: "user", credential: "secret" });

    expect(parseIceServers(undefined)).toEqual([]);
    expect(configuredIceServers("{quebrado")).toEqual([]);
    expect(() => parseIceServers("{}")).toThrowError(
      expect.objectContaining({ code: "WEBRTC_CONFIG_INVALID" }),
    );
    expect(() => parseIceServers(JSON.stringify([{ urls: "http://example.org" }]))).toThrowError(
      expect.objectContaining({ code: "WEBRTC_CONFIG_INVALID" }),
    );
    expect(() => parseIceServers(JSON.stringify([{ username: "sem-url" }]))).toThrowError(
      expect.objectContaining({ code: "WEBRTC_CONFIG_INVALID" }),
    );
    expect(() => parseIceServers(JSON.stringify(["stun:example.org"]))).toThrowError(
      expect.objectContaining({ code: "WEBRTC_CONFIG_INVALID" }),
    );
  });
});

describe("classifySelectedPath", () => {
  it("classifica direto quando o par selecionado não usa candidato relay", () => {
    const reports = new Map<string, Record<string, unknown>>([
      ["t", { id: "t", type: "transport", selectedCandidatePairId: "p" }],
      ["p", { id: "p", type: "candidate-pair", localCandidateId: "l", remoteCandidateId: "r" }],
      ["l", { id: "l", type: "local-candidate", candidateType: "host" }],
      ["r", { id: "r", type: "remote-candidate", candidateType: "srflx" }],
    ]);
    expect(classifySelectedPath(reports)).toBe("direct");
  });

  it("classifica relay quando qualquer ponta é TURN e unknown sem par selecionado", () => {
    const relay = new Map<string, Record<string, unknown>>([
      ["t", { id: "t", type: "transport", selectedCandidatePairId: "p" }],
      ["p", { id: "p", type: "candidate-pair", localCandidateId: "l", remoteCandidateId: "r" }],
      ["l", { id: "l", type: "local-candidate", candidateType: "host" }],
      ["r", { id: "r", type: "remote-candidate", candidateType: "relay" }],
    ]);
    expect(classifySelectedPath(relay)).toBe("relay");
    expect(classifySelectedPath(new Map())).toBe("unknown");
  });
});

describe("WebRtcPeerTransportFactory", () => {
  it("detecta ausência de RTCPeerConnection e recusa criar conexão sem WebRTC", () => {
    const factory = new WebRtcPeerTransportFactory({ rtc: null });
    expect(factory.supported).toBe(false);
    expect(() =>
      factory.create({ remoteNodeId: "nb_2", sessionId: "sess_1", role: "initiator" }),
    ).toThrowError(expect.objectContaining({ code: "WEBRTC_UNSUPPORTED" }));
    const automatic = new WebRtcPeerTransportFactory();
    expect(automatic.supported).toBe(false);
  });

  it("iniciador cria oferta, emite ICE, abre Data Channel ordenado, troca mensagens e mede direto/relay", async () => {
    const pcs: FakeRtcPeer[] = [];
    const configs: RTCConfiguration[] = [];
    const factory = new WebRtcPeerTransportFactory({
      rtc: (config) => {
        configs.push(config);
        const pc = new FakeRtcPeer();
        pcs.push(pc);
        return pc as unknown as RTCPeerConnection;
      },
      iceServers: [{ urls: "stun:stun.example.org:3478" }],
    });
    expect(factory.supported).toBe(true);
    expect(factory.getIceServers()).toEqual([{ urls: "stun:stun.example.org:3478" }]);

    const connection = factory.create({
      remoteNodeId: "nb_2",
      sessionId: "sess_1234567890abcdef",
      role: "initiator",
    });
    const h = handlers();
    connection.setHandlers(h);

    const offer = await connection.createOffer();
    expect(JSON.parse(offer)).toEqual({ type: "offer", sdp: "v=0 offer" });
    expect(configs[0]).toEqual({ iceServers: [{ urls: "stun:stun.example.org:3478" }] });
    const pc = pcs[0];
    const channel = pc.channels[0];
    expect(channel.label).toBe("enois-p2p");
    expect(pc.channelOptions).toEqual({ ordered: true });
    expect(h.ice).toHaveLength(1);
    expect(JSON.parse(h.ice[0]).candidate).toContain("candidate:");

    expect(connection.send("antes-de-abrir")).toBe(false);
    channel.triggerOpen();
    channel.triggerOpen();
    expect(h.open).toBe(1);
    expect(connection.send("ola")).toBe(true);
    expect(channel.sent).toEqual(["ola"]);

    channel.triggerMessage("resposta");
    expect(h.messages).toEqual(["resposta"]);
    channel.triggerMessage(new Uint8Array([1, 2, 3]));
    expect(h.close).toEqual(["binary-frame-rejected"]);
    expect(connection.send("depois-de-fechar")).toBe(false);

    pc.setStats([
      { id: "t", type: "transport", selectedCandidatePairId: "p" },
      { id: "p", type: "candidate-pair", localCandidateId: "l", remoteCandidateId: "r" },
      { id: "l", type: "local-candidate", candidateType: "host" },
      { id: "r", type: "remote-candidate", candidateType: "host" },
    ]);
    expect(await connection.getPath()).toBe("direct");
    pc.setStats([
      { id: "t", type: "transport", selectedCandidatePairId: "p" },
      { id: "p", type: "candidate-pair", localCandidateId: "l", remoteCandidateId: "r" },
      { id: "l", type: "local-candidate", candidateType: "relay" },
      { id: "r", type: "remote-candidate", candidateType: "host" },
    ]);
    expect(await connection.getPath()).toBe("relay");
    connection.close();
    expect(pc.closed).toBe(true);
  });

  it("respondente aceita oferta, devolve resposta, recebe canal, valida SDP/ICE e propaga falha de conexão", async () => {
    const pcs: FakeRtcPeer[] = [];
    const factory = new WebRtcPeerTransportFactory({
      rtc: () => {
        const pc = new FakeRtcPeer();
        pcs.push(pc);
        return pc as unknown as RTCPeerConnection;
      },
      iceServers: [],
    });
    const connection = factory.create({
      remoteNodeId: "nb_1",
      sessionId: "sess_1234567890abcdef",
      role: "responder",
    });
    const h = handlers();
    connection.setHandlers(h);
    const pc = pcs[0];

    const answer = await connection.acceptOffer(
      JSON.stringify({ type: "offer", sdp: "v=0 offer" }),
    );
    expect(JSON.parse(answer)).toEqual({ type: "answer", sdp: "v=0 answer" });
    expect(pc.remoteDescription?.sdp).toBe("v=0 offer");
    await connection.acceptAnswer(JSON.stringify({ type: "answer", sdp: "v=0 answer" }));
    expect(pc.remoteDescription?.sdp).toBe("v=0 answer");
    await connection.addIceCandidate(
      JSON.stringify({ candidate: "candidate:1 1 udp 1 127.0.0.1 9 typ host", sdpMid: "0" }),
    );
    expect(pc.candidates).toHaveLength(1);

    await expect(connection.acceptOffer("não-json")).rejects.toMatchObject({
      code: "WEBRTC_SIGNAL_INVALID",
    });
    await expect(
      connection.acceptOffer(JSON.stringify({ type: "rollback", sdp: "x" })),
    ).rejects.toMatchObject({ code: "WEBRTC_SIGNAL_INVALID" });
    await expect(
      connection.acceptAnswer(JSON.stringify({ type: "offer", sdp: "x" })),
    ).rejects.toMatchObject({ code: "WEBRTC_SIGNAL_INVALID" });
    await expect(connection.addIceCandidate("{}")).rejects.toMatchObject({
      code: "WEBRTC_SIGNAL_INVALID",
    });

    const incoming = new FakeChannel("enois-p2p", true);
    pc.simulateIncomingChannel(incoming);
    incoming.triggerOpen();
    expect(h.open).toBe(1);
    incoming.triggerMessage("vindo-do-par");
    expect(h.messages).toEqual(["vindo-do-par"]);

    pc.setConnectionState("failed");
    expect(h.close).toEqual(["connection-failed"]);
    connection.close();
  });
});
