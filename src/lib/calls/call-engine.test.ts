import type { CallJoin } from "@/types/application/call/call-join";
import type { CallRoster } from "@/types/application/call/call-roster";
import type { CallRosterEntry } from "@/types/application/call/call-roster-entry";
import type { CallSignalInput } from "@/types/application/call/call-signal-input";
import type { CallSignalKind } from "@/types/application/call/call-signal-kind";
import type { CallSignalView } from "@/types/application/call/call-signal-view";
import type { CallView } from "@/types/application/call/call-view";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallEngine } from "./call-engine";

// `MediaStream` do jsdom não existe: as fakes abaixo cobrem só o que o motor usa.
class FakeTrack {
  kind: string;
  enabled = true;
  readyState = "live";
  stopCalls = 0;
  private deviceId: string | undefined;
  private listeners = new Map<string, Set<() => void>>();

  constructor(kind: string, deviceId?: string) {
    this.kind = kind;
    this.deviceId = deviceId;
  }

  getSettings(): { deviceId?: string } {
    return this.deviceId ? { deviceId: this.deviceId } : {};
  }

  addEventListener(type: string, listener: () => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  fire(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
  }

  stop(): void {
    this.stopCalls += 1;
    this.readyState = "ended";
    this.fire("ended");
  }
}

class FakeMediaStream {
  private tracks: FakeTrack[];

  constructor(tracks: FakeTrack[] = []) {
    this.tracks = [...tracks];
  }

  getTracks(): FakeTrack[] {
    return [...this.tracks];
  }

  getAudioTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === "audio");
  }

  getVideoTracks(): FakeTrack[] {
    return this.tracks.filter((track) => track.kind === "video");
  }
}

class FakeSender {
  track: FakeTrack | null = null;
  replaceTrack = vi.fn(async (track: FakeTrack | null) => {
    this.track = track;
  });
}

class FakeDataChannel {
  label: string;
  readyState = "connecting";
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  private listeners = new Map<string, Set<() => void>>();

  constructor(label: string) {
    this.label = label;
  }

  addEventListener(type: string, listener: () => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  open(): void {
    this.readyState = "open";
    for (const listener of [...(this.listeners.get("open") ?? [])]) listener();
    this.onopen?.();
  }

  receive(data: unknown): void {
    this.onmessage?.({ data });
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    if (this.readyState === "closed") return;
    this.readyState = "closed";
    this.onclose?.();
  }
}

class FakeTransceiver {
  mid: string;
  kind: string;
  direction: string;
  sender: FakeSender;
  receiver: { track: FakeTrack | null };

  constructor(
    mid: string,
    kind: string,
    direction: string,
    sender: FakeSender,
    receiverTrack: FakeTrack | null,
  ) {
    this.mid = mid;
    this.kind = kind;
    this.direction = direction;
    this.sender = sender;
    this.receiver = { track: receiverTrack };
  }
}

class FakePC {
  static instances: FakePC[] = [];

  config: unknown;
  signalingState = "stable";
  connectionState = "new";
  iceConnectionState = "new";
  localDescription: { type: string; sdp?: string } | null = null;
  remoteDescription: { type: string; sdp?: string } | null = null;
  transceivers: FakeTransceiver[] = [];
  channels: FakeDataChannel[] = [];
  createdChannel: FakeDataChannel | null = null;
  closed = false;
  private nextMid = 0;

  onnegotiationneeded: (() => void) | null = null;
  onicecandidate:
    | ((event: {
        candidate: {
          candidate: string;
          sdpMid: string | null;
          sdpMLineIndex: number | null;
          usernameFragment: string | null;
        } | null;
      }) => void)
    | null = null;
  ontrack: ((event: { track: FakeTrack; transceiver: { mid: string } }) => void) | null = null;
  ondatachannel: ((event: { channel: FakeDataChannel }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  oniceconnectionstatechange: (() => void) | null = null;

  constructor(config: unknown) {
    this.config = config;
    FakePC.instances.push(this);
  }

  createOffer = vi.fn(async (_options?: { iceRestart?: boolean }) => ({
    type: "offer",
    sdp: "v=0 offer",
  }));

  createAnswer = vi.fn(async () => ({ type: "answer", sdp: "v=0 answer" }));

  setLocalDescription = vi.fn(async (description: { type: string; sdp?: string }) => {
    if (description.type === "rollback") {
      this.localDescription = null;
      this.signalingState = "stable";
      return;
    }
    this.localDescription = {
      type: description.type,
      sdp: description.sdp ?? (description.type === "offer" ? "v=0 offer" : "v=0 answer"),
    };
    this.signalingState = description.type === "offer" ? "have-local-offer" : "stable";
  });

  setRemoteDescription = vi.fn(async (description: { type: string; sdp?: string }) => {
    this.remoteDescription = {
      type: description.type,
      sdp: description.sdp ?? "v=0 remote",
    };
    this.signalingState = description.type === "offer" ? "have-remote-offer" : "stable";
  });

  addIceCandidate = vi.fn(async (_candidate: unknown) => {});

  addTransceiver = (kind: string, init?: { direction?: string }): FakeTransceiver => {
    const transceiver = new FakeTransceiver(
      `m${this.nextMid++}`,
      kind,
      init?.direction ?? "sendrecv",
      new FakeSender(),
      new FakeTrack(kind),
    );
    this.transceivers.push(transceiver);
    return transceiver;
  };

  addTrack = (track: FakeTrack, _stream?: unknown): FakeSender => {
    const sender = new FakeSender();
    sender.track = track;
    this.transceivers.push(
      new FakeTransceiver(
        `m${this.nextMid++}`,
        track.kind,
        "sendrecv",
        sender,
        new FakeTrack(track.kind),
      ),
    );
    return sender;
  };

  getSenders = (): FakeSender[] => this.transceivers.map((transceiver) => transceiver.sender);

  getTransceivers = (): FakeTransceiver[] => this.transceivers;

  createDataChannel = (label: string, _options?: unknown): FakeDataChannel => {
    const channel = new FakeDataChannel(label);
    this.channels.push(channel);
    this.createdChannel = channel;
    return channel;
  };

  close = vi.fn(() => {
    this.closed = true;
    this.signalingState = "closed";
    this.connectionState = "closed";
    this.iceConnectionState = "closed";
  });

  emitCandidate(candidate: string): void {
    this.onicecandidate?.({
      candidate: {
        candidate,
        sdpMid: "0",
        sdpMLineIndex: 0,
        usernameFragment: "u",
      },
    });
  }

  emitRemoteTrack(track: FakeTrack, mid: string): void {
    this.ontrack?.({ track, transceiver: { mid } });
  }
}

let engines: CallEngine[] = [];
let mediaDevices: ReturnType<typeof makeMediaDevices>;
let originalMediaDevices: PropertyDescriptor | undefined;

function makeMediaDevices() {
  return {
    enumerateDevices: vi.fn(async () => [
      { kind: "audioinput", deviceId: "mic-1", label: "Microfone 1" },
      { kind: "videoinput", deviceId: "cam-1", label: "Câmera 1" },
      { kind: "audiooutput", deviceId: "spk-1", label: "Alto-falante 1" },
    ]),
    getUserMedia: vi.fn(async (_constraints?: unknown) => new FakeMediaStream([])),
    getDisplayMedia: vi.fn(async (_options?: unknown) => new FakeMediaStream([])),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
}

function audioTrack(deviceId = "mic-1"): FakeTrack {
  return new FakeTrack("audio", deviceId);
}

function videoTrack(deviceId = "cam-1"): FakeTrack {
  return new FakeTrack("video", deviceId);
}

function fakeStream(tracks: FakeTrack[]): FakeMediaStream {
  return new FakeMediaStream(tracks);
}

function streamTracks(stream: MediaStream | null | undefined): FakeTrack[] {
  if (!stream) return [];
  return (stream as unknown as FakeMediaStream).getTracks();
}

function makeCall(id: string, hostUserId: string | null): CallView {
  return {
    id,
    kind: "AUDIO",
    modality: "DIRECT",
    conversationId: "conv_1",
    groupId: null,
    topicId: null,
    eventId: null,
    tableId: null,
    initiatorId: hostUserId ?? "a",
    hostUserId,
    displayName: "Chamada",
    state: "ACTIVE",
    createdAt: "2026-01-01T00:00:00Z",
    answeredAt: null,
    endedAt: null,
    endReason: null,
    expiresAt: null,
    participantCount: 1,
    isInitiator: true,
    myState: null,
  };
}

function rosterEntries(userIds: string[], hostUserId: string | null): CallRosterEntry[] {
  return userIds.map((userId, index) => ({
    userId,
    displayName: `Pessoa ${userId}`,
    host: userId === hostUserId,
    initiator: index === 0,
    joinedAt: `2026-01-01T00:00:${String(index).padStart(2, "0")}Z`,
  }));
}

function makeJoin(
  userIds: string[],
  _localUserId: string,
  hostUserId: string | null,
  overrides: Partial<CallJoin> = {},
): CallJoin {
  const callId = overrides.callId ?? "call_1";
  const kind = overrides.kind ?? "AUDIO";
  return {
    callId,
    kind,
    modality: "DIRECT",
    roomId: "room_1",
    hostUserId,
    iceServers: [{ urls: ["stun:stun.l.google.com:19302"] }],
    signalPollIntervalMs: 200,
    signalTtlSeconds: 180,
    roster: rosterEntries(userIds, hostUserId),
    call: { ...makeCall(callId, hostUserId), kind, hostUserId },
    ...overrides,
  };
}

function makeApi() {
  return {
    sendSignal: vi.fn(async (_callId: string, _input: CallSignalInput): Promise<unknown> => ({
      id: "1",
      createdAt: "2026-01-01T00:00:00Z",
    })),
    signals: vi.fn(async (_callId: string, _after: number): Promise<CallSignalView[]> => []),
    roster: vi.fn(async (callId: string): Promise<CallRoster> => ({
      callId,
      hostUserId: null,
      participants: [],
    })),
  };
}

function makeEngine(
  userIds: string[],
  localUserId: string,
  hostUserId: string | null,
  options: {
    kind?: "AUDIO" | "VIDEO";
    initialMedia?: MediaStream | null;
    mediaNotice?: string | null;
    join?: Partial<CallJoin>;
  } = {},
) {
  const kind = options.kind ?? "AUDIO";
  const join = makeJoin(userIds, localUserId, hostUserId, { ...(options.join ?? {}), kind });
  const api = makeApi();
  const engine = new CallEngine({
    callId: join.callId,
    localUserId,
    kind,
    join,
    initialMedia: options.initialMedia ?? null,
    mediaNotice: options.mediaNotice ?? null,
    api,
  });
  engines.push(engine);
  return { engine, api };
}

function signal(
  id: string,
  fromUserId: string,
  kind: CallSignalKind,
  payload: object,
): CallSignalView {
  return {
    id,
    fromUserId,
    kind,
    payload: JSON.stringify(payload),
    createdAt: "2026-01-01T00:00:00Z",
  };
}

async function flush(): Promise<void> {
  for (let index = 0; index < 50; index += 1) await Promise.resolve();
}

function lastSignal(api: ReturnType<typeof makeApi>): CallSignalInput | undefined {
  const calls = api.sendSignal.mock.calls;
  return calls[calls.length - 1]?.[1];
}

beforeEach(() => {
  FakePC.instances = [];
  engines = [];
  vi.stubGlobal("RTCPeerConnection", FakePC);
  vi.stubGlobal("MediaStream", FakeMediaStream);
  mediaDevices = makeMediaDevices();
  originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: mediaDevices,
  });
});

afterEach(() => {
  for (const engine of engines) engine.stop();
  engines = [];
  if (originalMediaDevices) {
    Object.defineProperty(navigator, "mediaDevices", originalMediaDevices);
  } else {
    Reflect.deleteProperty(navigator, "mediaDevices");
  }
  vi.unstubAllGlobals();
});

describe("CallEngine topologia e ciclo de vida", () => {
  it("até quatro pessoas abre malha direta sem passar mídia pelo servidor e limpa tudo ao parar", async () => {
    const audio = audioTrack("mic-1");
    const { engine } = makeEngine(["b", "a", "c"], "a", "b", {
      initialMedia: fakeStream([audio]) as unknown as MediaStream,
    });
    const listener = vi.fn();
    engine.subscribe(listener);

    engine.start();
    await flush();

    const state = engine.getState();
    expect(state).toMatchObject({
      topology: "mesh",
      hostUserId: "b",
      audioMuted: false,
      videoOff: true,
      selectedMicrophoneId: "mic-1",
    });
    expect(state.participants.map((participant) => participant.userId).sort()).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(state.participants.find((participant) => participant.userId === "a")).toMatchObject({
      isLocal: true,
      isHost: false,
      audioMuted: false,
      videoOff: true,
    });
    expect(state.participants.find((participant) => participant.userId === "b")).toMatchObject({
      isHost: true,
      isLocal: false,
    });
    expect(
      streamTracks(
        state.participants.find((participant) => participant.userId === "a")?.mediaStream,
      ),
    ).toEqual([audio]);
    expect(listener).toHaveBeenCalled();

    expect(FakePC.instances).toHaveLength(2);
    for (const pc of FakePC.instances) {
      expect(pc.config).toEqual({ iceServers: [{ urls: ["stun:stun.l.google.com:19302"] }] });
      expect(pc.getSenders().some((sender) => sender.track === audio)).toBe(true);
      expect(pc.channels).toHaveLength(1);
    }

    engine.stop();
    for (const pc of FakePC.instances) {
      expect(pc.closed).toBe(true);
      expect(pc.channels[0]?.readyState).toBe("closed");
    }
    expect(audio.stopCalls).toBe(1);
    engine.stop();
    expect(audio.stopCalls).toBe(1);
  });

  it("quando o host cai outro assume e as conexões que ficam seguem de pé", async () => {
    const audio = audioTrack("mic-1");
    const { engine, api } = makeEngine(["a", "b", "c"], "a", "b", {
      initialMedia: fakeStream([audio]) as unknown as MediaStream,
    });
    engine.start();
    await flush();
    expect(FakePC.instances).toHaveLength(2);
    const pcB = FakePC.instances[0];
    const pcC = FakePC.instances[1];
    if (!pcB || !pcC) throw new Error("conexões esperadas");

    pcC.connectionState = "connected";
    pcC.iceConnectionState = "connected";
    pcC.onconnectionstatechange?.();
    expect(
      engine.getState().participants.find((participant) => participant.userId === "c")?.connection,
    ).toBe("connected");

    api.roster.mockResolvedValueOnce({
      callId: "call_1",
      hostUserId: "c",
      participants: [
        {
          userId: "a",
          displayName: "Pessoa a",
          host: true,
          initiator: true,
          joinedAt: "2026-01-01T00:00:00Z",
        },
        {
          userId: "c",
          displayName: "Pessoa c",
          host: true,
          initiator: false,
          joinedAt: "2026-01-01T00:00:02Z",
        },
      ],
    });
    engine.refreshRoster();
    await flush();

    const state = engine.getState();
    expect(state).toMatchObject({ hostUserId: "c", topology: "mesh" });
    expect(state.participants.map((participant) => participant.userId).sort()).toEqual(["a", "c"]);
    expect(state.participants.find((participant) => participant.userId === "a")?.isHost).toBe(
      false,
    );
    expect(state.participants.find((participant) => participant.userId === "c")?.isHost).toBe(true);
    expect(state.participants.find((participant) => participant.userId === "c")?.connection).toBe(
      "connected",
    );
    expect(pcB.closed).toBe(true);
    expect(pcC.closed).toBe(false);
    expect(FakePC.instances).toHaveLength(2);
    expect(pcC.getSenders().some((sender) => sender.track === audio)).toBe(true);
  });

  it("acima de quatro pessoas só mantém os vizinhos do anel e refaz o anel quando alguém sai", async () => {
    const audio = audioTrack("mic-1");
    const { engine, api } = makeEngine(["a", "b", "c", "d", "e", "f"], "c", "a", {
      initialMedia: fakeStream([audio]) as unknown as MediaStream,
    });
    engine.start();
    await flush();

    expect(engine.getState().topology).toBe("relay");
    expect(FakePC.instances).toHaveLength(2);
    const pcB = FakePC.instances[0];
    const pcD = FakePC.instances[1];
    if (!pcB || !pcD) throw new Error("vizinhos esperados");

    pcB.onnegotiationneeded?.();
    await flush();
    expect(lastSignal(api)).toMatchObject({ toUserId: "b", kind: "OFFER" });
    pcD.onnegotiationneeded?.();
    await flush();
    expect(lastSignal(api)).toMatchObject({ toUserId: "d", kind: "OFFER" });

    api.roster.mockResolvedValueOnce({
      callId: "call_1",
      hostUserId: "e",
      participants: ["a", "c", "d", "e", "f"].map((userId, index) => ({
        userId,
        displayName: `Pessoa ${userId}`,
        host: userId === "e",
        initiator: userId === "a",
        joinedAt: `2026-01-01T00:00:0${index}Z`,
      })),
    });
    engine.refreshRoster();
    await flush();

    const state = engine.getState();
    expect(state).toMatchObject({ hostUserId: "e", topology: "relay" });
    expect(state.participants.map((participant) => participant.userId).sort()).toEqual([
      "a",
      "c",
      "d",
      "e",
      "f",
    ]);
    expect(state.participants.find((participant) => participant.userId === "e")?.isHost).toBe(true);
    expect(pcB.closed).toBe(true);
    expect(pcD.closed).toBe(false);
    expect(FakePC.instances).toHaveLength(3);
    const pcA = FakePC.instances[2];
    if (!pcA) throw new Error("novo vizinho esperado");
    expect(pcA.closed).toBe(false);
    expect(pcA.getSenders().some((sender) => sender.track === audio)).toBe(true);
    expect(pcD.getSenders().some((sender) => sender.track === audio)).toBe(true);
  });
});

describe("CallEngine sinalização", () => {
  it("puxa sinais pelo cursor, guarda ICE adiantado e responde oferta com answer", async () => {
    const { engine, api } = makeEngine(["a", "b"], "a", "a");
    api.signals
      .mockResolvedValueOnce([
        signal("40", "b", "ICE", {
          candidate: "cand-1",
          sdpMid: "0",
          sdpMLineIndex: 0,
          usernameFragment: "u",
        }),
        signal("41", "b", "OFFER", {
          type: "offer",
          sdp: "v=0 remote-offer",
          ownersByMid: { m0: "b" },
        }),
      ])
      .mockResolvedValue([]);

    engine.start();
    await flush();
    engine.wakeSignals();
    await flush();

    expect(api.signals).toHaveBeenNthCalledWith(1, "call_1", 0);
    const pc = FakePC.instances[0];
    if (!pc) throw new Error("conexão esperada");
    expect(pc.setRemoteDescription).toHaveBeenCalledWith({
      type: "offer",
      sdp: "v=0 remote-offer",
    });
    expect(pc.createAnswer).toHaveBeenCalledTimes(1);
    expect(pc.addIceCandidate).toHaveBeenCalledWith({
      candidate: "cand-1",
      sdpMid: "0",
      sdpMLineIndex: 0,
      usernameFragment: "u",
    });
    const answerCall = api.sendSignal.mock.calls.find((call) => call[1].kind === "ANSWER");
    expect(answerCall?.[0]).toBe("call_1");
    expect(answerCall?.[1].toUserId).toBe("b");
    expect(JSON.parse(answerCall?.[1].payload ?? "{}")).toMatchObject({
      type: "answer",
      sdp: "v=0 answer",
    });

    engine.wakeSignals();
    await flush();
    expect(api.signals).toHaveBeenNthCalledWith(2, "call_1", 41);
  });

  it("negocia oferta local, envia candidato ICE e aplica answer", async () => {
    const audio = audioTrack("mic-1");
    const { engine, api } = makeEngine(["a", "b"], "a", "a", {
      initialMedia: fakeStream([audio]) as unknown as MediaStream,
    });
    engine.start();
    await flush();
    const pc = FakePC.instances[0];
    if (!pc) throw new Error("conexão esperada");

    pc.onnegotiationneeded?.();
    await flush();
    expect(pc.createOffer).toHaveBeenCalled();
    expect(pc.setLocalDescription.mock.calls[0]?.[0]).toMatchObject({ type: "offer" });
    const offerCall = api.sendSignal.mock.calls.find((call) => call[1].kind === "OFFER");
    expect(offerCall?.[1].toUserId).toBe("b");
    const offerPayload = JSON.parse(offerCall?.[1].payload ?? "{}") as {
      type: string;
      sdp: string;
      ownersByMid: Record<string, string>;
    };
    expect(offerPayload).toMatchObject({ type: "offer", sdp: "v=0 offer" });
    expect(Object.values(offerPayload.ownersByMid)).toContain("a");

    pc.emitCandidate("local-cand");
    await flush();
    const iceCall = api.sendSignal.mock.calls.find((call) => call[1].kind === "ICE");
    expect(JSON.parse(iceCall?.[1].payload ?? "{}")).toMatchObject({
      candidate: "local-cand",
      sdpMid: "0",
      sdpMLineIndex: 0,
    });

    api.signals.mockResolvedValueOnce([
      signal("7", "b", "ANSWER", { type: "answer", sdp: "v=0 remote-answer" }),
    ]);
    engine.wakeSignals();
    await flush();
    expect(pc.setRemoteDescription).toHaveBeenCalledWith({
      type: "answer",
      sdp: "v=0 remote-answer",
    });
    expect(pc.signalingState).toBe("stable");

    pc.connectionState = "connected";
    pc.iceConnectionState = "connected";
    pc.onconnectionstatechange?.();
    pc.oniceconnectionstatechange?.();
    expect(
      engine.getState().participants.find((participant) => participant.userId === "b")?.connection,
    ).toBe("connected");
  });

  it("numa colisão de ofertas quem é polite desfaz a oferta local e responde", async () => {
    const { engine, api } = makeEngine(["a", "b"], "a", "b");
    engine.start();
    await flush();
    const pc = FakePC.instances[0];
    if (!pc) throw new Error("conexão esperada");

    pc.signalingState = "have-local-offer";
    api.signals.mockResolvedValueOnce([
      signal("1", "b", "OFFER", { type: "offer", sdp: "v=0 b-offer" }),
    ]);
    engine.wakeSignals();
    await flush();

    expect(pc.setLocalDescription.mock.calls.some((call) => call[0]?.type === "rollback")).toBe(
      true,
    );
    expect(pc.setRemoteDescription).toHaveBeenCalledWith({ type: "offer", sdp: "v=0 b-offer" });
    expect(pc.createAnswer).toHaveBeenCalledTimes(1);
    const answerCall = api.sendSignal.mock.calls.find((call) => call[1].kind === "ANSWER");
    expect(answerCall?.[1].toUserId).toBe("b");
  });

  it("numa colisão quem não é polite ignora a oferta e o ICE daquele instante", async () => {
    const { engine, api } = makeEngine(["a", "b"], "b", "a");
    engine.start();
    await flush();
    const pc = FakePC.instances[0];
    if (!pc) throw new Error("conexão esperada");

    pc.signalingState = "have-local-offer";
    api.signals.mockResolvedValueOnce([
      signal("1", "a", "OFFER", { type: "offer", sdp: "v=0 a-offer" }),
      signal("2", "a", "ICE", { candidate: "cand-ignored" }),
    ]);
    engine.wakeSignals();
    await flush();

    expect(pc.setRemoteDescription).not.toHaveBeenCalled();
    expect(pc.createAnswer).not.toHaveBeenCalled();
    expect(pc.addIceCandidate).not.toHaveBeenCalled();
  });
});

describe("CallEngine DataChannel e mídia", () => {
  it("troca mudo e câmera pelo DataChannel com sequência e encaminha aos outros", async () => {
    const audio = audioTrack("mic-1");
    const { engine } = makeEngine(["a", "b", "c"], "a", "a", {
      initialMedia: fakeStream([audio]) as unknown as MediaStream,
    });
    engine.start();
    await flush();
    const pcB = FakePC.instances[0];
    const pcC = FakePC.instances[1];
    const channelB = pcB?.createdChannel;
    const channelC = pcC?.createdChannel;
    if (!channelB || !channelC) throw new Error("canais esperados");

    channelB.open();
    channelC.open();
    expect(channelB.sent).toHaveLength(1);
    expect(channelC.sent).toHaveLength(1);
    expect(JSON.parse(channelB.sent[0] ?? "{}")).toMatchObject({
      type: "state",
      userId: "a",
      audioMuted: false,
      videoOff: true,
      seq: 1,
    });
    channelB.sent.length = 0;
    channelC.sent.length = 0;

    channelB.receive(
      JSON.stringify({ type: "state", userId: "b", audioMuted: true, videoOff: true, seq: 5 }),
    );
    await flush();
    expect(
      engine.getState().participants.find((participant) => participant.userId === "b"),
    ).toMatchObject({ audioMuted: true, videoOff: true });
    expect(channelC.sent.map((raw) => JSON.parse(raw))).toEqual([
      expect.objectContaining({
        type: "state",
        userId: "b",
        audioMuted: true,
        videoOff: true,
        seq: 5,
      }),
    ]);

    channelC.sent.length = 0;
    channelB.receive(
      JSON.stringify({ type: "state", userId: "b", audioMuted: false, videoOff: false, seq: 5 }),
    );
    await flush();
    expect(
      engine.getState().participants.find((participant) => participant.userId === "b"),
    ).toMatchObject({ audioMuted: true, videoOff: true });
    expect(channelC.sent).toHaveLength(0);

    channelB.receive(
      JSON.stringify({ type: "state", userId: "b", audioMuted: false, videoOff: false, seq: 6 }),
    );
    await flush();
    expect(
      engine.getState().participants.find((participant) => participant.userId === "b"),
    ).toMatchObject({ audioMuted: false, videoOff: false });
    expect(channelC.sent).toHaveLength(1);

    channelC.sent.length = 0;
    channelB.receive(
      JSON.stringify({ type: "state", userId: "a", audioMuted: true, videoOff: true, seq: 99 }),
    );
    await flush();
    expect(
      engine.getState().participants.find((participant) => participant.userId === "a"),
    ).toMatchObject({ audioMuted: false, videoOff: true });
    expect(channelC.sent).toHaveLength(0);
  });

  it("pede microfone e câmera sob demanda, troca dispositivo e para as faixas ao encerrar", async () => {
    const { engine } = makeEngine(["a", "b"], "a", "a", { kind: "VIDEO" });
    engine.start();
    await flush();
    const pc = FakePC.instances[0];
    const channel = pc?.createdChannel;
    if (!pc || !channel) throw new Error("conexão esperada");
    channel.open();
    expect(engine.getState()).toMatchObject({ audioMuted: true, videoOff: true });

    const micA = audioTrack("mic-a");
    mediaDevices.getUserMedia.mockResolvedValueOnce(fakeStream([micA]));
    await engine.toggleAudio();
    await flush();
    expect(mediaDevices.getUserMedia).toHaveBeenLastCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
    expect(engine.getState()).toMatchObject({
      audioMuted: false,
      selectedMicrophoneId: "mic-a",
    });
    expect(pc.getSenders().some((sender) => sender.track === micA)).toBe(true);
    expect(
      pc.transceivers.find((transceiver) => transceiver.sender.track === micA)?.direction,
    ).toBe("sendrecv");
    expect(JSON.parse(channel.sent.at(-1) ?? "{}")).toMatchObject({
      type: "state",
      userId: "a",
      audioMuted: false,
      videoOff: true,
    });

    await engine.toggleAudio();
    await flush();
    expect(micA.enabled).toBe(false);
    expect(engine.getState().audioMuted).toBe(true);
    expect(JSON.parse(channel.sent.at(-1) ?? "{}")).toMatchObject({ audioMuted: true });

    const camA = videoTrack("cam-a");
    mediaDevices.getUserMedia.mockResolvedValueOnce(fakeStream([camA]));
    await engine.toggleVideo();
    await flush();
    expect(mediaDevices.getUserMedia).toHaveBeenLastCalledWith({
      audio: false,
      video: { facingMode: "user" },
    });
    expect(engine.getState()).toMatchObject({ videoOff: false, selectedCameraId: "cam-a" });
    expect(pc.getSenders().some((sender) => sender.track === camA)).toBe(true);
    expect(
      pc.transceivers.find((transceiver) => transceiver.sender.track === camA)?.direction,
    ).toBe("sendrecv");

    await engine.toggleVideo();
    await flush();
    expect(camA.enabled).toBe(false);
    expect(engine.getState().videoOff).toBe(true);

    const micB = audioTrack("mic-b");
    mediaDevices.getUserMedia.mockResolvedValueOnce(fakeStream([micB]));
    await engine.selectMicrophone("mic-b");
    await flush();
    expect(mediaDevices.getUserMedia).toHaveBeenLastCalledWith({
      audio: expect.objectContaining({ deviceId: { exact: "mic-b" } }),
      video: false,
    });
    expect(engine.getState().selectedMicrophoneId).toBe("mic-b");
    expect(pc.getSenders().some((sender) => sender.track === micB)).toBe(true);
    expect(micA.stopCalls).toBe(1);

    const camB = videoTrack("cam-b");
    mediaDevices.getUserMedia.mockResolvedValueOnce(fakeStream([camB]));
    await engine.selectCamera("cam-b");
    await flush();
    expect(engine.getState().selectedCameraId).toBe("cam-b");
    expect(pc.getSenders().some((sender) => sender.track === camB)).toBe(true);
    expect(camA.stopCalls).toBe(1);

    engine.stop();
    expect(micB.stopCalls).toBe(1);
    expect(camB.stopCalls).toBe(1);
  });

  it("selecionar microfone numa conexão que ainda não tinha áudio coloca a faixa no envio", async () => {
    const { engine } = makeEngine(["a", "b"], "a", "a");
    engine.start();
    await flush();
    const pc = FakePC.instances[0];
    if (!pc) throw new Error("conexão esperada");
    expect(pc.getSenders().every((sender) => sender.track === null)).toBe(true);

    const mic = audioTrack("mic-1");
    mediaDevices.getUserMedia.mockResolvedValueOnce(fakeStream([mic]));
    await engine.selectMicrophone("mic-1");
    await flush();

    expect(pc.getSenders().some((sender) => sender.track === mic)).toBe(true);
    expect(pc.transceivers.find((transceiver) => transceiver.sender.track === mic)?.direction).toBe(
      "sendrecv",
    );
    expect(engine.getState()).toMatchObject({
      audioMuted: true,
      selectedMicrophoneId: "mic-1",
    });
  });

  it("compartilha a tela pelo mesmo vídeo e volta para a câmera quando termina", async () => {
    const audio = audioTrack("mic-1");
    const camera = videoTrack("cam-1");
    const { engine } = makeEngine(["a", "b"], "a", "a", {
      kind: "VIDEO",
      initialMedia: fakeStream([audio, camera]) as unknown as MediaStream,
    });
    engine.start();
    await flush();
    const pc = FakePC.instances[0];
    if (!pc) throw new Error("conexão esperada");

    const screen = videoTrack("screen");
    mediaDevices.getDisplayMedia.mockResolvedValueOnce(fakeStream([screen]));
    await engine.toggleScreenShare();
    await flush();
    expect(engine.getState()).toMatchObject({ screenSharing: true, videoOff: false });
    expect(pc.getSenders().some((sender) => sender.track === screen)).toBe(true);
    expect(pc.getSenders().some((sender) => sender.track === camera)).toBe(false);

    screen.fire("ended");
    await flush();
    expect(engine.getState()).toMatchObject({ screenSharing: false, videoOff: false });
    expect(screen.stopCalls).toBe(1);
    expect(pc.getSenders().some((sender) => sender.track === camera)).toBe(true);
    expect(pc.getSenders().some((sender) => sender.track === screen)).toBe(false);

    mediaDevices.getDisplayMedia.mockRejectedValueOnce(
      new DOMException("negado", "NotAllowedError"),
    );
    const noticeBefore = engine.getState().mediaNotice;
    await engine.toggleScreenShare();
    await flush();
    expect(engine.getState().screenSharing).toBe(false);
    expect(engine.getState().mediaNotice).toBe(noticeBefore);
  });

  it("não deixa faixa viva se o motor parar enquanto pede o dispositivo", async () => {
    const { engine } = makeEngine(["a", "b"], "a", "a");
    engine.start();
    await flush();
    const lateTrack = audioTrack("mic-1");
    let resolveMedia = (_stream: FakeMediaStream): void => {};
    const pending = new Promise<FakeMediaStream>((resolve) => {
      resolveMedia = resolve;
    });
    mediaDevices.getUserMedia.mockReturnValueOnce(pending);

    const selecting = engine.selectMicrophone("mic-1");
    engine.stop();
    resolveMedia(fakeStream([lateTrack]));
    await selecting;

    expect(lateTrack.stopCalls).toBe(1);
  });
});

describe("CallEngine encaminhamento no anel", () => {
  it("encaminha a mídia recebida do vizinho anterior para o próximo sem duplicar dono", async () => {
    const localAudio = audioTrack("local");
    const { engine, api } = makeEngine(["a", "b", "c", "d", "e", "f"], "c", "a", {
      initialMedia: fakeStream([localAudio]) as unknown as MediaStream,
    });
    engine.start();
    await flush();
    const pcB = FakePC.instances[0];
    const pcD = FakePC.instances[1];
    if (!pcB || !pcD) throw new Error("vizinhos esperados");

    api.signals.mockResolvedValueOnce([
      signal("1", "b", "OFFER", {
        type: "offer",
        sdp: "v=0 remote-offer",
        ownersByMid: { "m-remote": "a" },
      }),
    ]);
    engine.wakeSignals();
    await flush();
    expect(pcB.setRemoteDescription).toHaveBeenCalled();

    const remoteTrack = audioTrack("remote-a");
    pcB.emitRemoteTrack(remoteTrack, "m-remote");
    await flush();
    const participantA = engine
      .getState()
      .participants.find((participant) => participant.userId === "a");
    expect(streamTracks(participantA?.mediaStream)).toContain(remoteTrack);
    expect(participantA?.connection).toBe("connected");
    expect(pcD.getSenders().filter((sender) => sender.track === remoteTrack)).toHaveLength(1);

    pcD.onnegotiationneeded?.();
    await flush();
    const offerCalls = api.sendSignal.mock.calls.filter(
      (call) => call[1].kind === "OFFER" && call[1].toUserId === "d",
    );
    const offerCall = offerCalls[offerCalls.length - 1];
    expect(offerCall).toBeDefined();
    const offerPayload = JSON.parse(offerCall?.[1].payload ?? "{}") as {
      ownersByMid?: Record<string, string>;
    };
    const forwardedSender = pcD
      .getTransceivers()
      .find((transceiver) => transceiver.sender.track === remoteTrack);
    expect(forwardedSender).toBeDefined();
    expect(offerPayload.ownersByMid?.[forwardedSender?.mid ?? ""]).toBe("a");

    pcB.emitRemoteTrack(remoteTrack, "m-remote");
    await flush();
    expect(pcD.getSenders().filter((sender) => sender.track === remoteTrack)).toHaveLength(1);

    remoteTrack.fire("ended");
    await flush();
    expect(
      streamTracks(
        engine.getState().participants.find((participant) => participant.userId === "a")
          ?.mediaStream,
      ),
    ).toHaveLength(0);
    expect(pcD.getSenders().some((sender) => sender.track === remoteTrack)).toBe(false);
  });
});
