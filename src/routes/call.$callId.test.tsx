// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import type { CallSessionState } from "@/types/application/call/call-session-state";
import type { CallView } from "@/types/application/call/call-view";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  navigate: vi.fn(),
  session: null as unknown as CallSessionState,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useParams: () => ({ callId: "call_1" }),
  }),
  useNavigate: () => mocks.navigate,
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("@/lib/calls/call-session", () => ({
  useCallSession: () => mocks.session,
}));
vi.mock("@/components/calls/calls-provider", () => ({
  useCalls: () => ({ open: mocks.open }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const { Route } = await import("./call.$callId");
const CallLanding = (Route as unknown as { options: { component: () => React.JSX.Element } })
  .options.component;

const session = (overrides: Partial<CallSessionState> = {}): CallSessionState => ({
  phase: "idle",
  call: null,
  join: null,
  minimized: false,
  error: null,
  waiting: [],
  ...overrides,
});

describe("/call/$callId", () => {
  let root: Root;
  let host: HTMLDivElement;

  const render = async (state: CallSessionState) => {
    mocks.session = state;
    await act(async () => root.render(<CallLanding />));
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.open.mockReset();
    mocks.open.mockResolvedValue(undefined);
    mocks.navigate.mockReset();
    mocks.session = session();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  it("pede para abrir a chamada e mostra o toque enquanto ela não carrega", async () => {
    await render(session());

    expect(mocks.open).toHaveBeenCalledWith("call_1");
    expect(host.textContent).toContain(texts.calls.ringing);
    expect(host.querySelector("button")).toBeNull();
  });

  it("abre a chamada quando o provider fica pronto depois do primeiro render", async () => {
    await render(session());
    expect(mocks.open).toHaveBeenCalledTimes(1);

    const pronto = vi.fn().mockResolvedValue(undefined);
    mocks.open = pronto;
    await act(async () => root.render(<CallLanding />));

    expect(pronto).toHaveBeenCalledWith("call_1");
  });

  it("mostra o erro com tentar de novo e volta para as mensagens em vez de tocar para sempre", async () => {
    await render(session({ phase: "error", error: "Chamada nao encontrada ou expirada." }));

    expect(host.textContent).toContain(texts.calls.loadError);
    expect(host.textContent).toContain("Chamada nao encontrada ou expirada.");
    expect(host.textContent).not.toContain(texts.calls.ringing);

    const tentar = [...host.querySelectorAll("button")].find(
      (button) => button.textContent === texts.root.error.retry,
    );
    expect(tentar).toBeDefined();
    await act(async () => tentar!.click());
    expect(mocks.open).toHaveBeenCalledTimes(2);

    const voltar = host.querySelector("a");
    expect(voltar?.getAttribute("href")).toBe("/mensagens");
    expect(voltar?.textContent).toBe(texts.calls.backToMessages);
  });

  it("volta para a conversa de origem quando a chamada entra na tela", async () => {
    await render(
      session({
        phase: "live",
        call: { id: "call_1", conversationId: "conv_1" } as CallView,
      }),
    );

    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/mensagens",
      search: { conversation: "conv_1" },
    });
  });

  it("volta para o evento de origem com o destaque do card", async () => {
    await render(
      session({
        phase: "live",
        call: { id: "call_1", eventId: "ev_1" } as CallView,
      }),
    );

    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/eventos",
      search: { evento: "ev_1" },
    });
  });

  it("volta para o Éroleplay quando a chamada é da voz de uma mesa", async () => {
    await render(
      session({
        phase: "live",
        call: { id: "call_1", tableId: "table_1" } as CallView,
      }),
    );

    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/roleplay" });
  });

  it("volta para a mentoria quando a chamada não tem outro ponto de origem", async () => {
    await render(
      session({
        phase: "live",
        call: { id: "call_1" } as CallView,
      }),
    );

    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/mentoria" });
  });
});
