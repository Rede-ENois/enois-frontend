// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminUserHistory: vi.fn(),
  adminWarnUser: vi.fn(),
  adminSanctionUser: vi.fn(),
  adminDeleteAccount: vi.fn(),
  adminRevokeWarning: vi.fn(),
  adminGrantSupporterSeal: vi.fn(),
  navigate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ navigate: mocks.navigate }),
}));
vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  moderationApi: mocks,
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: mocks.toast }) };
});

const { AdminProfilePanel } = await import("./admin-profile-panel");

const MOTIVO = "Motivo válido com dez caracteres";

describe("AdminProfilePanel — ações diretas sobre a conta", () => {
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
    await act(() => new Promise<void>((done) => setTimeout(done, 20)));
  };

  const botao = (label: string) =>
    [...document.body.querySelectorAll<HTMLButtonElement>("button")].find(
      (item) => item.textContent?.trim() === label,
    );

  const digitarMotivo = async (value: string) => {
    const input = document.body.querySelector<HTMLInputElement>(
      'input[aria-label="Motivo (mínimo 10 caracteres)"]',
    );
    if (!input) throw new Error("campo do motivo não apareceu");
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };

  const confirmar = async (rotulo = "Confirmar") => {
    const dialog = document.body.querySelector('[role="dialog"]');
    if (!dialog) throw new Error("diálogo de confirmação não abriu");
    const confirm = [...dialog.querySelectorAll<HTMLButtonElement>("button")].find(
      (item) => item.textContent?.trim() === rotulo,
    );
    if (!confirm) throw new Error("botão de confirmação não apareceu");
    await act(async () => confirm.click());
    await act(() => new Promise<void>((done) => setTimeout(done, 20)));
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    for (const fn of Object.values(mocks)) fn.mockReset();
    mocks.adminUserHistory.mockResolvedValue({ rows: [] });
    mocks.adminWarnUser.mockResolvedValue({ id: "warn_1" });
    mocks.adminSanctionUser.mockResolvedValue({ status: "ACTIVE" });
    mocks.adminDeleteAccount.mockResolvedValue({ outcome: "DELETED" });
    mocks.adminRevokeWarning.mockResolvedValue({ id: "warn_1" });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.body.replaceChildren();
    client.clear();
  });

  it("suspensão padrão de 7 dias envia SUSPENDED com a duração, não um BAN definitivo", async () => {
    await render();
    await digitarMotivo(MOTIVO);
    await act(async () => botao("Aplicar punição")?.click());
    await confirmar();

    expect(mocks.adminSanctionUser).toHaveBeenCalledWith("alvo", "SUSPENDED", MOTIVO, 7);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      "Sanção aplicada. A pessoa perde a sessão na hora.",
      "success",
    );
  });

  it("suspensão escolhida de 30 dias envia a duração selecionada", async () => {
    await render();
    await act(async () => botao("Suspender por 30 dias")?.click());
    await digitarMotivo(MOTIVO);
    await act(async () => botao("Aplicar punição")?.click());
    await confirmar();

    expect(mocks.adminSanctionUser).toHaveBeenCalledWith("alvo", "SUSPENDED", MOTIVO, 30);
  });

  it("banimento permanente continua sendo PERMABAN, sem duração", async () => {
    await render();
    await act(async () => botao("Banir permanentemente")?.click());
    await digitarMotivo(MOTIVO);
    await act(async () => botao("Aplicar punição")?.click());
    await confirmar();

    expect(mocks.adminSanctionUser).toHaveBeenCalledWith("alvo", "PERMABAN", MOTIVO);
  });

  it("exclusão de conta chama a API com o motivo e navega para o feed", async () => {
    await render();
    await digitarMotivo(MOTIVO);
    await act(async () => botao("Excluir conta")?.click());
    await confirmar();

    expect(mocks.adminDeleteAccount).toHaveBeenCalledWith("alvo", MOTIVO);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/feed" });
    expect(mocks.toast).toHaveBeenCalledWith("Conta excluída e anonimizada.", "success");
  });

  it("exclusão de conta com motivo curto não chama a API e mostra falha", async () => {
    await render();
    await digitarMotivo("curto");
    await act(async () => botao("Excluir conta")?.click());
    await confirmar();

    expect(mocks.adminDeleteAccount).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Não foi possível registrar a decisão.");
  });

  it("advertência continua sendo registrada com o motivo", async () => {
    await render();
    await digitarMotivo(MOTIVO);
    await act(async () => botao("Advertir")?.click());
    await confirmar();

    expect(mocks.adminWarnUser).toHaveBeenCalledWith("alvo", MOTIVO);
  });
});
