// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { CallEngineState } from "@/types/application/call/call-engine-state";
import type { CallJoin } from "@/types/application/call/call-join";
import type { CallView } from "@/types/application/call/call-view";
import type {
  CallIncomingDialogProps,
  CallMinimizedBarProps,
  CallRoomProps,
} from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setActiveCallEngine } from "@/lib/calls/call-engine-store";
import { callSessionStore, getCallSession } from "@/lib/calls/call-session";

import { CallPanel } from "./call-panel";

function callView(overrides: Partial<CallView> = {}): CallView {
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
    isInitiator: true,
    myState: "INVITED",
    ...overrides,
  };
}

function joinFor(call: CallView): CallJoin {
  return {
    callId: call.id,
    kind: call.kind,
    modality: call.modality,
    roomId: "room_1",
    hostUserId: "user_a",
    iceServers: [],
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
    call,
  };
}

const actions = vi.hoisted(() => ({
  answer: vi.fn(async () => {}),
  decline: vi.fn(async () => {}),
  close: vi.fn(),
  hangUp: vi.fn(async () => {}),
}));

vi.mock("@/components/calls/calls-provider", () => ({
  useCalls: () => ({
    startDirect: vi.fn(),
    startGroup: vi.fn(),
    startEvent: vi.fn(),
    answer: actions.answer,
    decline: actions.decline,
    open: vi.fn(),
    openMentoringSession: vi.fn(),
    leaveFromRoom: vi.fn(),
    close: actions.close,
    call: null,
  }),
  stateLabel: (state: string) => state,
}));

vi.mock("@/lib/calls/use-hang-up", () => ({
  useHangUp: () => actions.hangUp,
}));

vi.mock("@/lib/current-user", () => ({
  getCurrentUserId: () => "user_a",
}));

vi.mock("./call-report-dialog", () => ({
  CallReportDialog: (props: {
    callId: string;
    participants: unknown[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    defaultReportedUserId?: string | null;
  }) =>
    props.open ? (
      <div
        data-testid="report-dialog"
        data-call={props.callId}
        data-default={props.defaultReportedUserId ?? ""}
        data-people={props.participants.length}
      >
        <button type="button" onClick={() => props.onOpenChange(false)}>
          fechar-denuncia
        </button>
      </div>
    ) : null,
}));

vi.mock("@rede-enois/design-system/ui", () => ({
  Button: (props: React.ComponentProps<"button">) => <button {...props} />,
  Dialog: ({
    open,
    children,
  }: {
    open: boolean;
    children: React.ReactNode;
    onOpenChange?: (open: boolean) => void;
  }) => (open ? <div role="dialog">{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@rede-enois/design-system/domain", () => ({
  CallRoom: (props: CallRoomProps) => (
    <div
      data-testid="call-room"
      data-host-prop={props.hostUserId ?? ""}
      data-topology={props.topology ?? ""}
      data-elapsed={props.elapsedLabel ?? ""}
      data-title={props.title}
      data-status={props.statusLabel ?? ""}
    >
      <span>{props.title}</span>

      {props.participants.map((participant) => (
        <span
          key={participant.userId}
          data-testid={`participant-${participant.userId}`}
          data-local={participant.isLocal ? "1" : "0"}
          data-host={participant.isHost ? "1" : "0"}
          data-connection={participant.connection ?? ""}
        >
          {participant.displayName}
        </span>
      ))}

      {props.error ? <p role="alert">{props.error}</p> : null}

      <button type="button" onClick={props.controls.onToggleAudio}>
        toggle-audio
      </button>

      <button type="button" onClick={props.controls.onToggleVideo}>
        toggle-video
      </button>

      <button type="button" onClick={() => props.controls.onToggleScreenShare?.()}>
        toggle-screen
      </button>

      <button type="button" onClick={props.controls.onOpenSettings}>
        open-settings
      </button>

      <button type="button" onClick={props.controls.onReport}>
        report
      </button>

      {props.onReportParticipant ? (
        <button type="button" onClick={() => props.onReportParticipant?.("user_b")}>
          report-user
        </button>
      ) : null}

      <button type="button" onClick={props.controls.onHangUp}>
        hangup
      </button>

      <span data-testid="hangup-label">{props.controls.hangUpLabel ?? ""}</span>

      <button type="button" onClick={props.onToggleMinimize}>
        minimize
      </button>

      {props.onDismissError ? (
        <button type="button" onClick={props.onDismissError}>
          dismiss-error
        </button>
      ) : null}

      {props.deviceSettings?.open ? (
        <div data-testid="device-settings">
          <span>{props.deviceSettings.microphones.map((device) => device.label).join(",")}</span>

          <button type="button" onClick={() => props.deviceSettings?.onSelectMicrophone?.("mic_2")}>
            select-mic
          </button>
        </div>
      ) : null}
    </div>
  ),
  CallIncomingDialog: (props: CallIncomingDialogProps) =>
    props.open ? (
      <div data-testid="incoming" data-pending={props.pending ? "1" : "0"}>
        <span>{props.callerName}</span>

        {props.heldName ? <span data-testid="held-name">{props.heldName}</span> : null}

        {props.error ? <p role="alert">{props.error}</p> : null}

        <button type="button" disabled={props.pending} onClick={props.onAccept}>
          Atender
        </button>

        <button type="button" onClick={props.onDecline}>
          Recusar
        </button>
      </div>
    ) : null,
  CallMinimizedBar: (props: CallMinimizedBarProps) => (
    <div
      data-testid="minimized-bar"
      data-count={props.participantCount}
      data-elapsed={props.elapsedLabel ?? ""}
      data-muted={props.audioMuted ? "1" : "0"}
    >
      <span>{props.title}</span>

      <button type="button" onClick={props.onExpand}>
        expand
      </button>

      <button type="button" onClick={props.onHangUp}>
        minimized-hangup
      </button>
    </div>
  ),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function fakeEngine(initial: Partial<CallEngineState> = {}) {
  let state: CallEngineState = {
    callId: "call_1",
    topology: "mesh",
    hostUserId: "user_a",
    roster: [],
    participants: [
      {
        userId: "user_a",
        displayName: "Ana",
        isLocal: true,
        isHost: true,
        isInitiator: true,
        audioMuted: false,
        videoOff: false,
        connection: "connected",
      },
      {
        userId: "user_b",
        displayName: "Bia",
        isLocal: false,
        isHost: false,
        isInitiator: false,
        audioMuted: true,
        videoOff: true,
        connection: "connected",
      },
    ],
    audioMuted: false,
    videoOff: false,
    screenSharing: false,
    canShareScreen: true,
    speakersSupported: true,
    microphones: [{ deviceId: "mic_1", label: "Microfone interno" }],
    cameras: [{ deviceId: "cam_1", label: "Câmera interna" }],
    speakers: [],
    selectedMicrophoneId: "mic_1",
    selectedCameraId: null,
    selectedSpeakerId: null,
    mediaNotice: null,
    ...initial,
  };
  let listener: (() => void) | null = null;
  const engine = {
    getState: () => state,
    subscribe: (next: () => void) => {
      listener = next;
      return () => {
        listener = null;
      };
    },
    stop: vi.fn(),
    toggleAudio: vi.fn(async () => {}),
    toggleVideo: vi.fn(async () => {}),
    toggleScreenShare: vi.fn(async () => {}),
    selectMicrophone: vi.fn(async () => {}),
    selectCamera: vi.fn(async () => {}),
    selectSpeaker: vi.fn(),
    clearMediaNotice: vi.fn(),
  };
  return {
    engine,
    set(patch: Partial<CallEngineState>) {
      state = { ...state, ...patch };
      listener?.();
    },
  };
}

let root: Root;
let host: HTMLDivElement;
let client: QueryClient;

function button(label: string) {
  return Array.from(host.querySelectorAll("button")).find(
    (item) => item.textContent === label || item.getAttribute("aria-label") === label,
  );
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  for (const held of [...getCallSession().waiting]) callSessionStore.removeWaiting(held.id);
  callSessionStore.idle();
  setActiveCallEngine(null);
  actions.answer.mockReset();
  actions.answer.mockResolvedValue(undefined);
  actions.decline.mockReset();
  actions.decline.mockResolvedValue(undefined);
  actions.close.mockReset();
  actions.close.mockImplementation(() => callSessionStore.idle());
  actions.hangUp.mockReset();
  actions.hangUp.mockResolvedValue(undefined);
  host = document.createElement("div");
  document.body.append(host);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(host);
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <CallPanel />
      </QueryClientProvider>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  setActiveCallEngine(null);
  callSessionStore.idle();
  document.body.innerHTML = "";
});

describe("avisos do painel", () => {
  it("erro mostra o motivo e fecha pelo botão do diálogo", () => {
    act(() => callSessionStore.error("Você não participa desta conversa."));
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain(texts.calls.loadError);
    expect(host.textContent).toContain("Você não participa desta conversa.");

    act(() => button(texts.calls.dismissNotice)!.click());
    expect(actions.close).toHaveBeenCalled();
    expect(getCallSession().phase).toBe("idle");
  });

  it("encerrada mostra o estado e o nome da chamada", () => {
    act(() => callSessionStore.ended(callView({ state: "ENDED" })));
    expect(host.textContent).toContain("ENDED");
    expect(host.textContent).toContain("Ana");

    act(() => button(texts.common.close)!.click());
    expect(actions.close).toHaveBeenCalled();
  });

  it("chamando mostra a mídia, o estado e cancela pelo botão", () => {
    act(() => callSessionStore.ring(callView({ kind: "VIDEO", isInitiator: true }), "calling"));
    expect(host.textContent).toContain(texts.calls.videoTitle);
    expect(host.textContent).toContain("Ana");
    expect(host.textContent).toContain("RINGING");

    act(() => button(texts.calls.cancel)!.click());
    expect(actions.hangUp).toHaveBeenCalledTimes(1);
  });

  it("chamando com outra na fila anuncia quem vem a seguir", () => {
    act(() => callSessionStore.ring(callView(), "calling"));
    act(() => callSessionStore.ring(callView({ id: "call_2", displayName: "Bia" }), "incoming"));
    expect(host.textContent).toContain(texts.calls.nextInQueue("Bia"));
  });

  it("entrando mostra conectando em vez de um erro", () => {
    act(() => callSessionStore.joining(callView({ state: "ACTIVE" })));
    expect(host.textContent).toContain(texts.calls.connecting);
  });

  it("em grupo o título e o botão falam do Tamo junto", () => {
    act(() =>
      callSessionStore.ring(
        callView({
          modality: "GROUP",
          conversationId: null,
          groupId: "grupo_1",
          displayName: "Assuntos gerais",
          isInitiator: false,
        }),
        "calling",
      ),
    );
    expect(host.textContent).toContain(`${texts.calls.tamoJunto} · Assuntos gerais`);
    expect(button(texts.calls.end)).toBeDefined();
  });
});

describe("chamada recebida", () => {
  const incoming = (overrides: Partial<CallView> = {}) =>
    callView({ isInitiator: false, ...overrides });

  it("mostra quem liga e atende só depois do clique", async () => {
    act(() => callSessionStore.ring(incoming(), "incoming"));
    expect(host.textContent).toContain("Ana");
    expect(actions.answer).not.toHaveBeenCalled();

    await act(async () => button("Atender")!.click());
    expect(actions.answer).toHaveBeenCalledTimes(1);
  });

  it("recusar chama a recusa sem atender", () => {
    act(() => callSessionStore.ring(incoming(), "incoming"));
    act(() => button("Recusar")!.click());
    expect(actions.decline).toHaveBeenCalledTimes(1);
    expect(actions.answer).not.toHaveBeenCalled();
  });

  it("desabilita o atendimento enquanto a resposta está a caminho", async () => {
    let finish: () => void = () => {};
    actions.answer.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    act(() => callSessionStore.ring(incoming(), "incoming"));

    act(() => button("Atender")!.click());
    expect(host.querySelector('[data-testid="incoming"]')?.getAttribute("data-pending")).toBe("1");
    expect((button("Atender") as HTMLButtonElement).disabled).toBe(true);

    await act(async () => finish());
    expect(host.querySelector('[data-testid="incoming"]')?.getAttribute("data-pending")).toBe("0");
  });

  it("avisa quando há outra chamada esperando atrás", () => {
    act(() => callSessionStore.ring(incoming(), "incoming"));
    act(() => callSessionStore.ring(incoming({ id: "call_2", displayName: "Bia" }), "incoming"));
    expect(host.querySelector('[data-testid="held-name"]')?.textContent).toBe("Bia");
  });

  it("mostra o erro de atendimento no próprio diálogo", () => {
    act(() => callSessionStore.ring(incoming(), "incoming"));
    act(() => callSessionStore.error("Falha ao atender."));
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain("Falha ao atender.");
  });
});

describe("sala ao vivo", () => {
  function enterLive(overrides: Partial<CallView> = {}, engineInitial?: Partial<CallEngineState>) {
    const call = callView({ state: "ACTIVE", ...overrides });
    const engine = fakeEngine(engineInitial);
    act(() => {
      callSessionStore.live(joinFor(call));
      setActiveCallEngine(engine.engine as never);
    });
    return { call, engine };
  }

  it("desenha participantes, host, topologia e tempo com o estado do motor P2P", () => {
    enterLive(
      { kind: "VIDEO" },
      {
        topology: "relay",
        hostUserId: "user_b",
        participants: [
          {
            userId: "user_a",
            displayName: "Ana",
            isLocal: true,
            isHost: false,
            isInitiator: true,
            audioMuted: false,
            videoOff: false,
            connection: "connected",
          },
          {
            userId: "user_b",
            displayName: "Bia",
            isLocal: false,
            isHost: true,
            isInitiator: false,
            audioMuted: true,
            videoOff: true,
            connection: "connected",
          },
        ],
      },
    );
    const room = host.querySelector('[data-testid="call-room"]');
    expect(room).not.toBeNull();
    expect(room?.getAttribute("data-host-prop")).toBe("user_b");
    expect(room?.getAttribute("data-topology")).toBe("relay");
    expect(room?.getAttribute("data-status")).toBe("ACTIVE");
    expect(room?.getAttribute("data-elapsed")).toBeTruthy();
    expect(
      host.querySelector('[data-testid="participant-user_a"]')?.getAttribute("data-local"),
    ).toBe("1");
    expect(
      host.querySelector('[data-testid="participant-user_a"]')?.getAttribute("data-host"),
    ).toBe("0");
    expect(
      host.querySelector('[data-testid="participant-user_b"]')?.getAttribute("data-host"),
    ).toBe("1");
    expect(
      host.querySelector('[data-testid="participant-user_b"]')?.getAttribute("data-connection"),
    ).toBe("connected");
  });

  it("sem motor ainda usa o roster do join como retrato inicial", () => {
    const call = callView({ state: "ACTIVE", kind: "VIDEO" });
    act(() => callSessionStore.live(joinFor(call)));
    expect(
      host.querySelector('[data-testid="participant-user_a"]')?.getAttribute("data-local"),
    ).toBe("1");
    expect(
      host.querySelector('[data-testid="participant-user_a"]')?.getAttribute("data-host"),
    ).toBe("1");
    expect(
      host.querySelector('[data-testid="participant-user_b"]')?.getAttribute("data-host"),
    ).toBe("0");
    expect(
      host.querySelector('[data-testid="participant-user_b"]')?.getAttribute("data-connection"),
    ).toBe("connecting");
  });

  it("os controles chamam o motor da chamada", async () => {
    const { engine } = enterLive();
    act(() => button("toggle-audio")!.click());
    act(() => button("toggle-video")!.click());
    act(() => button("toggle-screen")!.click());
    expect(engine.engine.toggleAudio).toHaveBeenCalledTimes(1);
    expect(engine.engine.toggleVideo).toHaveBeenCalledTimes(1);
    expect(engine.engine.toggleScreenShare).toHaveBeenCalledTimes(1);

    act(() => button("open-settings")!.click());
    expect(host.querySelector('[data-testid="device-settings"]')?.textContent).toContain(
      "Microfone interno",
    );
    act(() => button("select-mic")!.click());
    expect(engine.engine.selectMicrophone).toHaveBeenCalledWith("mic_2");
  });

  it("mostra o aviso de mídia do motor e permite dispensá-lo", () => {
    const { engine } = enterLive({}, { mediaNotice: texts.calls.mediaDenied });
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(texts.calls.mediaDenied);

    act(() => button("dismiss-error")!.click());
    expect(engine.engine.clearMediaNotice).toHaveBeenCalledTimes(1);
  });

  it("abre a denúncia sem alvo e com alvo escolhido, e limpa o alvo ao fechar", () => {
    enterLive();
    act(() => button("report")!.click());
    expect(host.querySelector('[data-testid="report-dialog"]')?.getAttribute("data-default")).toBe(
      "",
    );
    expect(host.querySelector('[data-testid="report-dialog"]')?.getAttribute("data-people")).toBe(
      "2",
    );

    act(() => button("fechar-denuncia")!.click());
    expect(host.querySelector('[data-testid="report-dialog"]')).toBeNull();

    act(() => button("report-user")!.click());
    expect(host.querySelector('[data-testid="report-dialog"]')?.getAttribute("data-default")).toBe(
      "user_b",
    );

    act(() => button("fechar-denuncia")!.click());
    act(() => button("report")!.click());
    expect(host.querySelector('[data-testid="report-dialog"]')?.getAttribute("data-default")).toBe(
      "",
    );
  });

  it("minimiza para a barra sem largar a chamada e expande de volta", () => {
    enterLive();
    act(() => button("minimize")!.click());
    expect(getCallSession()).toMatchObject({ phase: "live", minimized: true });
    expect(host.querySelector('[data-testid="call-room"]')).toBeNull();

    const bar = host.querySelector('[data-testid="minimized-bar"]');
    expect(bar).not.toBeNull();
    expect(bar?.getAttribute("data-count")).toBe("2");
    expect(bar?.textContent).toContain("Ana");

    act(() => button("expand")!.click());
    expect(getCallSession().minimized).toBe(false);
    expect(host.querySelector('[data-testid="call-room"]')).not.toBeNull();
  });

  it("desligar pela sala e pela barra chama o hangUp", () => {
    enterLive();
    act(() => button("toggle-audio")!.click());
    act(() => button("hangup")!.click());
    expect(actions.hangUp).toHaveBeenCalledTimes(1);

    act(() => button("minimize")!.click());
    act(() => button("minimized-hangup")!.click());
    expect(actions.hangUp).toHaveBeenCalledTimes(2);
  });

  it("a chamada em grupo usa o rótulo Encerrar em vez de Desligar", () => {
    enterLive({
      modality: "GROUP",
      conversationId: null,
      groupId: "grupo_1",
      displayName: "Assuntos gerais",
    });
    expect(host.querySelector('[data-testid="hangup-label"]')?.textContent).toBe(texts.calls.end);
    expect(host.querySelector('[data-testid="call-room"]')?.getAttribute("data-title")).toBe(
      `${texts.calls.tamoJunto} · Assuntos gerais`,
    );
  });

  it("atualizar o estado do motor redesenha participantes e status", async () => {
    const { engine } = enterLive();
    act(() =>
      engine.set({
        participants: [
          {
            userId: "user_a",
            displayName: "Ana",
            isLocal: true,
            isHost: false,
            isInitiator: true,
            audioMuted: true,
            videoOff: true,
            connection: "connected",
          },
          {
            userId: "user_c",
            displayName: "Caio",
            isLocal: false,
            isHost: true,
            isInitiator: false,
            audioMuted: false,
            videoOff: false,
            connection: "connected",
          },
        ],
        hostUserId: "user_c",
      }),
    );
    await flush();
    expect(
      host.querySelector('[data-testid="participant-user_c"]')?.getAttribute("data-host"),
    ).toBe("1");
    expect(host.querySelector('[data-testid="participant-user_b"]')).toBeNull();
  });
});
