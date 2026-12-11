// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O selo de apoiador registrado à mão (issue #1230, view no DS pela #459): o painel do admin monta
 * a ação, manda o motivo como CORPO JSON (`{ reason }`) e, quanto a API responde "já tem", mostra o
 * estado registrado em vez do erro.
 */

const mocks = vi.hoisted(() => ({
  adminUserHistory: vi.fn(),
  adminGrantSupporterSeal: vi.fn(),
}));

class FakeApiError extends Error {
  constructor(
    public status: number,
    public code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ navigate: () => undefined }),
}));
vi.mock("@/lib/api", () => ({
  ApiError: FakeApiError,
  moderationApi: mocks,
}));

const { AdminProfilePanel } = await import("./admin-profile-panel");

const sealTexts = texts.platformAdmin.profile.seal;

describe("o selo de apoiador no painel do admin", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const render = async () => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <AdminProfilePanel username="alvo" />
        </QueryClientProvider>,
      );
    });
    await act(() => new Promise<void>((done) => setTimeout(done, 0)));
  };

  const botao = (rotulo: string) =>
    [...document.body.querySelectorAll<HTMLButtonElement>("button")].find(
      (item) => item.textContent?.trim() === rotulo,
    );

  const digitar = async (valor: string) => {
    const campo = document.body.querySelector<HTMLInputElement>(
      `input[aria-label="${sealTexts.placeholder}"]`,
    );
    if (!campo) throw new Error("campo do motivo do selo não apareceu");
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    await act(async () => {
      setter?.call(campo, valor);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.adminUserHistory.mockReset();
    mocks.adminGrantSupporterSeal.mockReset();
    mocks.adminUserHistory.mockResolvedValue({ rows: [] });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    client.clear();
  });

  it("registra com o motivo digitado e passa a mostrar o estado já registrado", async () => {
    mocks.adminGrantSupporterSeal.mockResolvedValue({ doacao: {} });
    await render();

    await act(async () => botao(sealTexts.button)?.click());
    await digitar("Pix chegou por outra conta");
    await act(async () => botao(sealTexts.confirm)?.click());
    await act(() => new Promise<void>((done) => setTimeout(done, 0)));

    expect(mocks.adminGrantSupporterSeal).toHaveBeenCalledWith(
      "alvo",
      "Pix chegou por outra conta",
    );
    expect(botao(sealTexts.button)).toBeUndefined();
    expect(document.body.textContent).toContain(sealTexts.already);
  });

  it("a API dizendo que já tem vira o estado registrado, sem erro", async () => {
    mocks.adminGrantSupporterSeal.mockRejectedValue(
      new FakeApiError(409, "SUPPORTER_SEAL_ALREADY_GRANTED", "Selo já registrado"),
    );
    await render();

    await act(async () => botao(sealTexts.button)?.click());
    await digitar("Pix chegou por outra conta");
    await act(async () => botao(sealTexts.confirm)?.click());
    await act(() => new Promise<void>((done) => setTimeout(done, 0)));

    expect(botao(sealTexts.button)).toBeUndefined();
    expect(document.body.textContent).toContain(sealTexts.already);
    expect(document.body.textContent).not.toContain("Selo já registrado");
  });
});
