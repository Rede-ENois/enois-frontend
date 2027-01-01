// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { CallJoin } from "@/types/application/call/call-join";
import type { CallView } from "@/types/application/call/call-view";
import type { CallsContextValue } from "@/types/application/call/calls-context-value";
import type { SessionAccess } from "@/types/application/mentor/session-access";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";
import { setActiveCallEngine } from "@/lib/calls/call-engine-store";
import { callSessionStore, forgetLeftCall, getCallSession } from "@/lib/calls/call-session";

import { CallsProvider, useCalls } from "./calls-provider";

const mocks = vi.hoisted(() => {
  const calls = new Map<string, CallView>();
  return {
    calls,
    open: vi.fn<() => Promise<CallView[]>>(),
    get: vi.fn<(id: string) => Promise<CallView>>(),
    join: vi.fn<(id: string) => Promise<CallJoin>>(),
    startDirect: vi.fn<(conversationId: string, kind: string) => Promise<CallView>>(),
    startGroup: vi.fn<(groupId: string, kind: string) => Promise<CallView>>(),
    startTopicCall: vi.fn<(groupId: string, topicId: string, kind: string) => Promise<CallView>>(),
    startEvent: vi.fn<(eventId: string, kind: string) => Promise<CallView>>(),
    answer: vi.fn<(id: string) => Promise<CallView>>(),
    decline: vi.fn<(id: string) => Promise<unknown>>(),
    cancel: vi.fn<(id: string) => Promise<unknown>>(),
    leave: vi.fn<(id: string) => Promise<unknown>>(),
    end: vi.fn<(id: string) => Promise<unknown>>(),
    fail: vi.fn<(id: string) => Promise<unknown>>(),
    presence: vi.fn<(id: string) => Promise<unknown>>(),
    roster: vi.fn(),
    signals: vi.fn(),
    sendSignal: vi.fn(),
    reportable: vi.fn(),
    report: vi.fn(),
    openOfConversation: vi.fn(),
    openOfGroup: vi.fn(),
    openOfTopic: vi.fn(),
    openOfEvent: vi.fn(),
    joinSession: vi.fn<(mentorId: string, sessionId: string) => Promise<SessionAccess>>(),
    acquireCallMedia: vi.fn(),
    ringtone: vi.fn(() => () => {}),
    unlockRingtoneAudio: vi.fn(() => () => {}),
    onCallEvent: null as ((event: { callId: string }) => void) | null,
    onCallSignalEvent: null as ((event: { callId: string }) => void) | null,
    engineInstances: [] as unknown[],
    startError: null as Error | null,
  };
});

vi.mock("@/lib/api/calls", () => ({
  callsApi: {
    open: mocks.open,
    get: mocks.get,
    join: mocks.join,
    startDirect: mocks.startDirect,
    startGroup: mocks.startGroup,
    startTopicCall: mocks.startTopicCall,
    startEvent: mocks.startEvent,
    answer: mocks.answer,
    decline: mocks.decline,
    cancel: mocks.cancel,
    leave: mocks.leave,
    end: mocks.end,
    fail: mocks.fail,
    presence: mocks.presence,
    roster: mocks.roster,
    signals: mocks.signals,
    sendSignal: mocks.sendSignal,
    reportable: mocks.reportable,
    report: mocks.report,
    openOfConversation: mocks.openOfConversation,
    openOfGroup: mocks.openOfGroup,
    openOfTopic: mocks.openOfTopic,
    openOfEvent: mocks.openOfEvent,
  },
}));
vi.mock("@/lib/api/mentors", () => ({
  mentorsApi: { joinSession: mocks.joinSession },
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/require-auth", () => ({ hasSession: () => true }));
vi.mock("@/lib/lite-mode", () => ({ readEconomicMode: () => false }));
vi.mock("@/lib/current-user", () => ({ getCurrentUserId: () => "user_a" }));
vi.mock("@/lib/calls/call-media-permission", () => ({
  acquireCallMedia: mocks.acquireCallMedia,
}));
vi.mock("@/lib/message-stream", () => ({
  subscribeToCallEvents: (listener: (event: { callId: string }) => void) => {
    mocks.onCallEvent = listener;
    return () => {
      if (mocks.onCallEvent === listener) mocks.onCallEvent = null;
    };
  },
  subscribeToCallSignalEvents: (listener: (event: { callId: string }) => void) => {
    mocks.onCallSignalEvent = listener;
    return () => {
      if (mocks.onCallSignalEvent === listener) mocks.onCallSignalEvent = null;
    };
  },
}));
vi.mock("@/lib/calls/call-engine", () => ({
  CallEngine: class {
    options: Record<string, unknown>;
    started = false;
    stopped = false;
    listeners = new Set<() => void>();
    start = vi.fn(() => {
      if (mocks.startError) throw mocks.startError;
      this.started = true;
    });
    stop = vi.fn(() => {
      this.stopped = true;
    });
    refreshRoster = vi.fn();
    wakeSignals = vi.fn();
    toggleAudio = vi.fn(async () => {});
    toggleVideo = vi.fn(async () => {});
    toggleScreenShare = vi.fn(async () => {});
    selectMicrophone = vi.fn(async () => {});
    selectCamera = vi.fn(async () => {});
    selectSpeaker = vi.fn();
    clearMediaNotice = vi.fn();
    constructor(options: Record<string, unknown>) {
      this.options = options;
      mocks.engineInstances.push(this);
    }
    getState() {
      const options = this.options as {
        callId: string;
        join: CallJoin;
        mediaNotice: string | null;
      };
      return {
        callId: options.callId,
        topology: "mesh",
        hostUserId: options.join.hostUserId,
        roster: options.join.roster,
        participants: [],
        audioMuted: false,
        videoOff: false,
        screenSharing: false,
        canShareScreen: false,
        speakersSupported: false,
        microphones: [],
        cameras: [],
        speakers: [],
        selectedMicrophoneId: null,
        selectedCameraId: null,
        selectedSpeakerId: null,
        mediaNotice: options.mediaNotice,
      };
    }
    subscribe(listener: () => void) {
      this.listeners.add(listener);
      return () => {
        this.listeners.delete(listener);
      };
    }
  },
}));
vi.mock("./call-ringtone", () => ({
  startRingtone: mocks.ringtone,
  unlockRingtoneAudio: mocks.unlockRingtoneAudio,
}));
vi.mock("./call-panel", () => ({ CallPanel: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function call(overrides: Partial<CallView> = {}): CallView {
  return {
    id: "call_1",
    kind: "AUDIO",
    modality: "DIRECT",
    conversationId: "conv_1",
    groupId: null,
    topicId: null,
    eventId: null,
    tableId: null,
    hostUserId: "user_a",
    initiatorId: "user_a",
    displayName: "Ana",
    state: "RINGING",
    createdAt: "2026-11-03T12:00:00Z",
    answeredAt: null,
    endedAt: null,
    endReason: null,
    expiresAt: null,
    participantCount: 1,
    isInitiator: false,
    myState: "INVITED",
    ...overrides,
  };
}

function joinFor(target: CallView): CallJoin {
  return {
    callId: target.id,
    kind: target.kind,
    modality: target.modality,
    roomId: `room_${target.id}`,
    hostUserId: target.hostUserId ?? "user_a",
    iceServers: [{ urls: ["stun:stun.l.google.com:19302"] }],
    signalPollIntervalMs: 200,
    signalTtlSeconds: 180,
    roster: [
      {
        userId: "user_a",
        displayName: "Ana",
        host: true,
        initiator: true,
        joinedAt: "2026-11-03T12:00:00Z",
      },
      {
        userId: "user_b",
        displayName: "Bia",
        host: false,
        initiator: false,
        joinedAt: "2026-11-03T12:00:01Z",
      },
    ],
    call: target,
  };
}

function fakeStream() {
  const tracks = [{ stop: vi.fn(), kind: "audio" }];
  const stream = {
    getTracks: () => tracks,
    getAudioTracks: () => tracks,
    getVideoTracks: () => [],
  } as unknown as MediaStream;
  return { stream, tracks };
}

function callEvent(callId: string) {
  return {
    callId,
    state: "RINGING",
    hostUserId: null,
    mentoringSessionId: null,
    mentoringMentorId: null,
  };
}

function serve(target: CallView) {
  mocks.calls.set(target.id, target);
}

function engineAt(index = 0) {
  return mocks.engineInstances[index] as unknown as {
    options: {
      callId: string;
      localUserId: string;
      kind: string;
      join: CallJoin;
      initialMedia: MediaStream | null;
      mediaNotice: string | null;
      api: unknown;
    };
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    getState: () => Record<string, unknown>;
    subscribe: (listener: () => void) => () => void;
    refreshRoster: ReturnType<typeof vi.fn>;
    wakeSignals: ReturnType<typeof vi.fn>;
  };
}

const actionRef: { current: CallsContextValue | null } = { current: null };

function CaptureActions() {
  actionRef.current = useCalls();
  return null;
}

async function flush() {
  await act(async () => {
    for (let index = 0; index < 6; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;
let client: QueryClient;

async function mount() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      <QueryClientProvider client={client}>
        <CallsProvider>
          <CaptureActions />
        </CallsProvider>
      </QueryClientProvider>,
    );
  });
  await flush();
}

beforeEach(() => {
  mocks.calls.clear();
  mocks.engineInstances.length = 0;
  mocks.startError = null;
  mocks.onCallEvent = null;
  mocks.onCallSignalEvent = null;
  for (const held of [...getCallSession().waiting]) callSessionStore.removeWaiting(held.id);
  callSessionStore.idle();
  forgetLeftCall();
  setActiveCallEngine(null);

  mocks.open.mockReset();
  mocks.open.mockResolvedValue([]);
  mocks.get.mockReset();
  mocks.get.mockImplementation(async (id: string) => {
    const found = mocks.calls.get(id);
    if (!found) throw new ApiError(404, "CALL_NOT_FOUND", "Chamada não encontrada.");
    return found;
  });
  mocks.join.mockReset();
  mocks.join.mockImplementation(async (id: string) => {
    const found = mocks.calls.get(id);
    if (!found) throw new ApiError(404, "CALL_NOT_FOUND", "Chamada não encontrada.");
    return joinFor(found);
  });
  mocks.startDirect.mockReset();
  mocks.startGroup.mockReset();
  mocks.startEvent.mockReset();
  mocks.answer.mockReset();
  mocks.answer.mockImplementation(async (id: string) => {
    const found = mocks.calls.get(id);
    return { ...(found ?? call({ id })), state: "CONNECTING" };
  });
  mocks.decline.mockReset();
  mocks.decline.mockResolvedValue({});
  mocks.cancel.mockReset();
  mocks.cancel.mockResolvedValue({});
  mocks.leave.mockReset();
  mocks.leave.mockResolvedValue({});
  mocks.end.mockReset();
  mocks.end.mockResolvedValue({});
  mocks.presence.mockReset();
  mocks.presence.mockResolvedValue({});
  mocks.joinSession.mockReset();
  mocks.acquireCallMedia.mockReset();
  mocks.acquireCallMedia.mockImplementation(async () => ({
    outcome: "granted",
    stream: fakeStream().stream,
  }));
  mocks.ringtone.mockClear();
  mocks.unlockRingtoneAudio.mockClear();
  actionRef.current = null;
});

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  if (host) {
    host.remove();
    host = null;
  }
  client?.clear();
  setActiveCallEngine(null);
  for (const held of [...getCallSession().waiting]) callSessionStore.removeWaiting(held.id);
  callSessionStore.idle();
  forgetLeftCall();
  actionRef.current = null;
});

describe("toque e aviso de chamada", () => {
  it("libera o áudio no primeiro gesto do usuário ao montar", async () => {
    await mount();
    expect(mocks.unlockRingtoneAudio).toHaveBeenCalled();
  });

  it("toca quando recebe uma chamada 1:1 pelo stream", async () => {
    const incoming = call({ isInitiator: false });
    serve(incoming);
    await mount();

    await act(async () => {
      mocks.onCallEvent?.(callEvent(incoming.id));
    });
    await flush();

    expect(mocks.get).toHaveBeenCalledWith(incoming.id);
    expect(getCallSession()).toMatchObject({ phase: "incoming", call: { id: incoming.id } });
    expect(mocks.ringtone).toHaveBeenCalledTimes(1);
    expect(mocks.ringtone).toHaveBeenCalledWith({ enabled: true, callId: incoming.id });
  });

  it("não reinicia o toque quando a mesma chamada atualiza no servidor", async () => {
    const incoming = call({ id: "call_stable", isInitiator: false });
    serve(incoming);
    await mount();

    await act(async () => {
      mocks.onCallEvent?.(callEvent(incoming.id));
    });
    await flush();
    expect(mocks.ringtone).toHaveBeenCalledTimes(1);

    serve({ ...incoming, participantCount: 2, displayName: "Ana (atualizada)" });
    await act(async () => {
      mocks.onCallEvent?.(callEvent(incoming.id));
    });
    await flush();

    expect(mocks.ringtone).toHaveBeenCalledTimes(1);
    expect(mocks.ringtone).toHaveBeenCalledWith({ enabled: true, callId: incoming.id });
  });

  it("não toca para chamada de grupo nem abre a sala do grupo sozinho", async () => {
    const group = call({
      modality: "GROUP",
      conversationId: null,
      groupId: "grupo_1",
      state: "RINGING",
      isInitiator: false,
    });
    serve(group);
    await mount();

    await act(async () => {
      mocks.onCallEvent?.(callEvent(group.id));
    });
    await flush();

    expect(mocks.ringtone).not.toHaveBeenCalled();
    expect(getCallSession().phase).toBe("idle");
  });

  it("não toca na chamada que eu mesmo iniciei", async () => {
    act(() => callSessionStore.ring(call({ isInitiator: true }), "calling"));
    await mount();
    expect(mocks.ringtone).not.toHaveBeenCalled();
  });

  it("retoma ao abrir o app a chamada 1:1 que ficou tocando", async () => {
    const waiting = call({ id: "call_restore", isInitiator: false });
    serve(waiting);
    mocks.open.mockResolvedValueOnce([waiting]);

    await mount();

    expect(getCallSession()).toMatchObject({ phase: "incoming", call: { id: "call_restore" } });
    expect(mocks.ringtone).toHaveBeenCalledTimes(1);
  });
});

describe("começar chamada e atender", () => {
  it("ligar pede mídia no clique e, quando o outro atende, entra com o mesmo stream", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    const ringing = call({ state: "RINGING", isInitiator: true });
    serve(ringing);
    mocks.startDirect.mockResolvedValue(ringing);
    await mount();

    await act(async () => {
      await actionRef.current?.startDirect("conv_1", "AUDIO");
    });

    expect(mocks.acquireCallMedia).toHaveBeenCalledWith("AUDIO");
    expect(mocks.startDirect).toHaveBeenCalledWith("conv_1", "AUDIO");
    expect(getCallSession()).toMatchObject({ phase: "calling", call: { id: ringing.id } });
    expect(mocks.ringtone).not.toHaveBeenCalled();

    const active = { ...ringing, state: "ACTIVE" as const };
    serve(active);
    await act(async () => {
      mocks.onCallEvent?.(callEvent(ringing.id));
    });
    await flush();

    expect(getCallSession().phase).toBe("live");
    expect(mocks.engineInstances).toHaveLength(1);
    const engine = engineAt();
    expect(engine.options.callId).toBe(ringing.id);
    expect(engine.options.localUserId).toBe("user_a");
    expect(engine.options.initialMedia).toBe(media.stream);
    expect(engine.options.mediaNotice).toBeNull();
    expect(engine.start).toHaveBeenCalledTimes(1);
    // A permissão foi pedida uma vez, no clique; o atendimento reaproveitou o stream.
    expect(mocks.acquireCallMedia).toHaveBeenCalledTimes(1);
    expect(mocks.join).toHaveBeenCalledWith(ringing.id);
  });

  it("Tamo junto nasce ao vivo e entra na sala na hora", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    const group = call({
      id: "call_group",
      modality: "GROUP",
      conversationId: null,
      groupId: "grupo_1",
      kind: "VIDEO",
      state: "ACTIVE",
      isInitiator: true,
      hostUserId: "user_b",
    });
    serve(group);
    mocks.startGroup.mockResolvedValue(group);
    await mount();

    await act(async () => {
      await actionRef.current?.startGroup("grupo_1", "VIDEO");
    });
    await flush();

    expect(mocks.acquireCallMedia).toHaveBeenCalledWith("VIDEO");
    expect(mocks.startGroup).toHaveBeenCalledWith("grupo_1", "VIDEO");
    expect(getCallSession().phase).toBe("live");
    const engine = engineAt();
    expect(engine.options.join).toMatchObject({
      callId: "call_group",
      kind: "VIDEO",
      hostUserId: "user_b",
    });
    expect(engine.options.mediaNotice).toBeNull();
  });

  it("sem permissão de câmera a sala abre do mesmo jeito, com o aviso de mídia", async () => {
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "denied", stream: null });
    const active = call({ id: "call_g", modality: "GROUP", groupId: "g1", state: "ACTIVE" });
    serve(active);
    mocks.startGroup.mockResolvedValue(active);
    await mount();

    await act(async () => {
      await actionRef.current?.startGroup("g1", "AUDIO");
    });
    await flush();

    expect(getCallSession().phase).toBe("live");
    expect(engineAt().options.initialMedia).toBeNull();
    expect(engineAt().options.mediaNotice).toBe(texts.calls.mediaDenied);
  });

  it("se começar a chamada falha depois da permissão, o stream é parado e o erro aparece", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    mocks.startDirect.mockRejectedValueOnce(
      new ApiError(403, "NOT_PARTICIPANT", "Você não participa desta conversa."),
    );
    await mount();

    await act(async () => {
      await actionRef.current?.startDirect("conv_1", "AUDIO");
    });

    expect(media.tracks[0].stop).toHaveBeenCalledTimes(1);
    expect(getCallSession()).toMatchObject({
      phase: "error",
      error: "Você não participa desta conversa.",
      join: null,
    });
  });

  it("atender pede mídia, registra presença, busca o join P2P e sobe o motor", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    const incoming = call({ state: "RINGING", isInitiator: false });
    const active = { ...incoming, state: "ACTIVE" as const };
    serve(active);
    act(() => callSessionStore.ring(incoming, "incoming"));
    await mount();

    await act(async () => {
      await actionRef.current?.answer();
    });
    await flush();

    expect(mocks.answer).toHaveBeenCalledWith(incoming.id);
    expect(mocks.join).toHaveBeenCalledWith(incoming.id);
    expect(mocks.engineInstances).toHaveLength(1);
    expect(engineAt().options.initialMedia).toBe(media.stream);
    expect(getCallSession()).toMatchObject({ phase: "live", join: { callId: incoming.id } });
  });

  it("se atender falha, o stream é parado e nenhum motor sobe", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    mocks.answer.mockRejectedValueOnce(
      new ApiError(403, "FORBIDDEN", "Você não participa desta chamada."),
    );
    const incoming = call({ isInitiator: false });
    serve(incoming);
    act(() => callSessionStore.ring(incoming, "incoming"));
    await mount();

    await act(async () => {
      await actionRef.current?.answer();
    });

    expect(media.tracks[0].stop).toHaveBeenCalledTimes(1);
    expect(mocks.engineInstances).toHaveLength(0);
    expect(getCallSession()).toMatchObject({
      phase: "error",
      error: "Você não participa desta chamada.",
    });
  });

  it("se o join falha depois do atendimento, avisa a saída da sala respondida", async () => {
    const incoming = call({ state: "RINGING", isInitiator: false });
    const answered = { ...incoming, state: "CONNECTING" as const };
    serve(answered);
    mocks.join.mockRejectedValueOnce(new Error("rede fora"));
    act(() => callSessionStore.ring(incoming, "incoming"));
    await mount();

    await act(async () => {
      await actionRef.current?.answer();
    });
    await flush();

    expect(mocks.leave).toHaveBeenCalledWith(incoming.id);
    expect(getCallSession().phase).toBe("error");
  });
});

describe("abrir e sair da sala", () => {
  it("abrir uma chamada ativa busca o join, cria o motor e fica ao vivo", async () => {
    const active = call({ state: "ACTIVE", hostUserId: "user_b" });
    serve(active);
    await mount();

    await act(async () => {
      await actionRef.current?.open(active.id);
    });
    await flush();

    expect(mocks.join).toHaveBeenCalledWith(active.id);
    expect(getCallSession()).toMatchObject({
      phase: "live",
      call: { id: active.id },
      minimized: false,
    });
    expect(engineAt().options.localUserId).toBe("user_a");
    expect(engineAt().options.join.hostUserId).toBe("user_b");
    expect(engineAt().start).toHaveBeenCalledTimes(1);
  });

  it("abrir uma chamada encerrada só mostra o motivo, sem join", async () => {
    const ended = call({ state: "ENDED" });
    serve(ended);
    await mount();

    await act(async () => {
      await actionRef.current?.open(ended.id);
    });

    expect(mocks.join).not.toHaveBeenCalled();
    expect(getCallSession()).toMatchObject({ phase: "ended", call: { id: ended.id } });
  });

  it("abrir chamada ainda tocando mostra o toque em vez de entrar", async () => {
    const ringing = call({ state: "RINGING", isInitiator: false });
    serve(ringing);
    await mount();

    await act(async () => {
      await actionRef.current?.open(ringing.id);
    });

    expect(mocks.join).not.toHaveBeenCalled();
    expect(getCallSession()).toMatchObject({ phase: "incoming", call: { id: ringing.id } });
  });

  it("entrada recusada por limite não é repetida sozinha quando o stream avisa de novo", async () => {
    const active = call({ state: "ACTIVE" });
    serve(active);
    mocks.join.mockRejectedValueOnce(
      new ApiError(429, "RATE_LIMITED", "Muitas requisicoes. Tente novamente em instantes."),
    );
    await mount();

    await act(async () => {
      await actionRef.current?.open(active.id);
    });
    await flush();
    expect(mocks.join).toHaveBeenCalledTimes(1);
    expect(getCallSession()).toMatchObject({ phase: "error" });

    await act(async () => {
      mocks.onCallEvent?.(callEvent(active.id));
    });
    await flush();

    expect(mocks.join).toHaveBeenCalledTimes(1);
    expect(getCallSession().phase).toBe("error");
  });

  it("chamada que terminou entre o clique e o join vira o aviso de encerrada, não erro seco", async () => {
    const target = call({ state: "ACTIVE" });
    const ended = { ...target, state: "ENDED" as const };
    serve(target);
    mocks.get.mockReset().mockResolvedValueOnce(target).mockResolvedValue(ended);
    mocks.join.mockRejectedValueOnce(new ApiError(409, "CALL_ENDED", "A chamada terminou."));
    await mount();

    await act(async () => {
      await actionRef.current?.open(target.id);
    });
    await flush();

    expect(getCallSession()).toMatchObject({ phase: "ended", call: { state: "ENDED" } });
  });

  it("sair da sala para o motor, fecha a tela e avisa o servidor com leave", async () => {
    const active = call({ state: "ACTIVE" });
    serve(active);
    await mount();
    await act(async () => {
      await actionRef.current?.open(active.id);
    });
    await flush();
    const engine = engineAt();

    await act(async () => {
      await actionRef.current?.leaveFromRoom(active.id);
    });
    await flush();

    expect(engine.stop).toHaveBeenCalled();
    expect(mocks.leave).toHaveBeenCalledWith(active.id);
    expect(mocks.end).not.toHaveBeenCalled();
    expect(getCallSession().phase).toBe("idle");
  });

  it("aviso de saída atrasado de outra chamada não fecha a sala atual", async () => {
    const active = call({ state: "ACTIVE" });
    serve(active);
    await mount();
    await act(async () => {
      await actionRef.current?.open(active.id);
    });
    await flush();

    await act(async () => {
      await actionRef.current?.leaveFromRoom("call_anterior");
    });

    expect(mocks.leave).not.toHaveBeenCalled();
    expect(getCallSession().phase).toBe("live");
  });

  it("tirar o motor do ar depois de encerrar avisa a sala e limpa a mídia pendente", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    const ringing = call({ state: "RINGING", isInitiator: true });
    serve(ringing);
    mocks.startDirect.mockResolvedValue(ringing);
    await mount();
    await act(async () => {
      await actionRef.current?.startDirect("conv_1", "AUDIO");
    });

    const ended = { ...ringing, state: "ENDED" as const };
    serve(ended);
    await act(async () => {
      mocks.onCallEvent?.(callEvent(ringing.id));
    });
    await flush();

    expect(getCallSession().phase).toBe("ended");
    expect(media.tracks[0].stop).toHaveBeenCalledTimes(1);
  });
});

describe("sinais, roster e encerramento", () => {
  async function enterLive(active: CallView) {
    serve(active);
    await mount();
    await act(async () => {
      await actionRef.current?.open(active.id);
    });
    await flush();
    return engineAt();
  }

  it("evento call-signal acorda a caixa de entrada só do motor daquela chamada", async () => {
    const active = call({ state: "ACTIVE" });
    const engine = await enterLive(active);

    act(() => {
      mocks.onCallSignalEvent?.({
        callId: active.id,
        signalId: "11",
        fromUserId: "user_b",
        kind: "OFFER",
      } as never);
    });
    expect(engine.wakeSignals).toHaveBeenCalledTimes(1);

    act(() => {
      mocks.onCallSignalEvent?.({
        callId: "outra",
        signalId: "12",
        fromUserId: "user_b",
        kind: "OFFER",
      } as never);
    });
    expect(engine.wakeSignals).toHaveBeenCalledTimes(1);
  });

  it("evento call atualiza o roster e encerra o motor quando a chamada termina", async () => {
    const active = call({ state: "ACTIVE" });
    const engine = await enterLive(active);
    await act(async () => {
      mocks.onCallEvent?.(callEvent(active.id));
    });
    await flush();
    expect(engine.refreshRoster).toHaveBeenCalled();

    serve({ ...active, state: "ENDED" });
    await act(async () => {
      mocks.onCallEvent?.(callEvent(active.id));
    });
    await flush();

    expect(getCallSession().phase).toBe("ended");
    expect(engine.stop).toHaveBeenCalled();
  });
});

describe("fila de chamadas", () => {
  async function twoIncoming() {
    const first = call({ id: "call_1", state: "RINGING", isInitiator: false });
    const second = call({
      id: "call_2",
      state: "RINGING",
      isInitiator: false,
      displayName: "Bia",
    });
    serve(first);
    serve(second);
    await mount();
    await act(async () => {
      mocks.onCallEvent?.(callEvent(first.id));
    });
    await flush();
    await act(async () => {
      mocks.onCallEvent?.(callEvent(second.id));
    });
    await flush();
    return { first, second };
  }

  it("a segunda chamada não tira a primeira da tela", async () => {
    const { first, second } = await twoIncoming();
    expect(getCallSession().call?.id).toBe(first.id);
    expect(getCallSession().waiting.map((held) => held.id)).toEqual([second.id]);
  });

  it("recusar a chamada da fila não fecha a que está na tela", async () => {
    const { first, second } = await twoIncoming();

    await act(async () => {
      await actionRef.current?.decline(second.id);
    });

    expect(mocks.decline).toHaveBeenCalledWith(second.id);
    expect(getCallSession().call?.id).toBe(first.id);
    expect(getCallSession().waiting).toEqual([]);
  });

  it("atender uma da fila a põe na tela e devolve a de cima para a fila", async () => {
    const { first, second } = await twoIncoming();
    const active = { ...second, state: "ACTIVE" as const };
    serve(active);
    mocks.answer.mockResolvedValueOnce({ ...second, state: "CONNECTING" });
    mocks.join.mockResolvedValueOnce(joinFor(active));

    await act(async () => {
      await actionRef.current?.answer(second.id);
    });
    await flush();

    expect(mocks.answer).toHaveBeenCalledWith(second.id);
    expect(getCallSession()).toMatchObject({
      phase: "live",
      call: { id: second.id },
    });
    expect(getCallSession().waiting.map((held) => held.id)).toEqual([first.id]);
    expect(mocks.leave).not.toHaveBeenCalled();
  });

  it("atender a fila no meio de uma ligação avisa a saída antes de entrar na nova", async () => {
    const live = call({ id: "call_1", state: "ACTIVE" });
    const queued = call({
      id: "call_2",
      state: "RINGING",
      isInitiator: false,
      displayName: "Bia",
    });
    serve(live);
    serve(queued);
    await mount();
    await act(async () => {
      await actionRef.current?.open(live.id);
    });
    await flush();
    act(() => callSessionStore.ring(queued, "incoming"));

    const order: string[] = [];
    mocks.leave.mockImplementation(async (id: string) => {
      order.push(`leave:${id}`);
    });
    mocks.answer.mockImplementation(async (id: string) => {
      order.push(`answer:${id}`);
      return { ...queued, state: "CONNECTING" as const };
    });
    const active2 = { ...queued, state: "ACTIVE" as const };
    serve(active2);
    mocks.join.mockResolvedValueOnce(joinFor(active2));

    await act(async () => {
      await actionRef.current?.answer(queued.id);
    });
    await flush();

    expect(order).toEqual(["leave:call_1", "answer:call_2"]);
    expect(getCallSession()).toMatchObject({ phase: "live", call: { id: "call_2" } });
    expect(getCallSession().waiting).toEqual([]);
  });

  it("quando a chamada da tela termina, a próxima da fila assume", async () => {
    const { first, second } = await twoIncoming();
    serve({ ...first, state: "ENDED" });

    await act(async () => {
      mocks.onCallEvent?.(callEvent(first.id));
    });
    await flush();
    await flush();

    expect(getCallSession()).toMatchObject({
      phase: "incoming",
      call: { id: second.id },
      waiting: [],
    });
  });
});

describe("mentoria nativa", () => {
  it("entra na sala P2P devolvida pelo servidor sem pedir join de chamada de novo", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    const active = call({ id: "call_mentoria", kind: "VIDEO", state: "ACTIVE" });
    serve(active);
    const join = joinFor(active);
    mocks.joinSession.mockResolvedValueOnce({
      sessionId: "sessao_1",
      roomMode: "ENOIS_SESSION",
      roomUrl: null,
      call: join,
    });
    await mount();

    await act(async () => {
      await actionRef.current?.openMentoringSession("mentor_1", "sessao_1");
    });
    await flush();

    expect(mocks.acquireCallMedia).toHaveBeenCalledWith("VIDEO");
    expect(mocks.joinSession).toHaveBeenCalledWith("mentor_1", "sessao_1");
    expect(mocks.join).not.toHaveBeenCalled();
    expect(getCallSession()).toMatchObject({ phase: "live", call: { id: "call_mentoria" } });
    const engine = engineAt();
    expect(engine.options.join).toBe(join);
    expect(engine.options.initialMedia).toBe(media.stream);
  });

  it("sala externa (CUSTOM) abre o link do mentor e não sobe motor", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    mocks.joinSession.mockResolvedValueOnce({
      sessionId: "sessao_custom",
      roomMode: "CUSTOM",
      roomUrl: "https://meet.example/sala",
      call: null,
    });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    try {
      await mount();
      await act(async () => {
        await actionRef.current?.openMentoringSession("mentor_1", "sessao_custom");
      });

      expect(open).toHaveBeenCalledWith(
        "https://meet.example/sala",
        "_blank",
        "noopener,noreferrer",
      );
      expect(mocks.engineInstances).toHaveLength(0);
      expect(getCallSession().phase).toBe("idle");
      expect(media.tracks[0].stop).toHaveBeenCalledTimes(1);
    } finally {
      open.mockRestore();
    }
  });

  it("se a autorização da sessão falha, mostra o motivo e solta a mídia", async () => {
    const media = fakeStream();
    mocks.acquireCallMedia.mockResolvedValueOnce({ outcome: "granted", stream: media.stream });
    mocks.joinSession.mockRejectedValueOnce(
      new ApiError(403, "FORBIDDEN", "Você não participa desta sessão."),
    );
    await mount();

    await act(async () => {
      await actionRef.current?.openMentoringSession("mentor_1", "sessao_1");
    });

    expect(getCallSession()).toMatchObject({
      phase: "error",
      error: "Você não participa desta sessão.",
    });
    expect(mocks.engineInstances).toHaveLength(0);
    expect(media.tracks[0].stop).toHaveBeenCalledTimes(1);
  });
});
