// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { SuggestionAdminView } from "@/types/application/suggestion/suggestion-admin-view";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Fila de sugestões do painel: sugestão pública aprova e publica pela API; sugestão de suporte
 * (privada) abre o formulário já preenchido e nunca chama a aprovação pública.
 */

const mocks = vi.hoisted(() => ({
  adminList: vi.fn(),
  approve: vi.fn(),
  approvePrefilled: vi.fn(),
  reject: vi.fn(),
  toast: vi.fn(),
  open: vi.fn(),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    suggestionsApi: {
      adminList: (p: unknown) => mocks.adminList(p),
      approve: (id: string) => mocks.approve(id),
      approvePrefilled: (id: string) => mocks.approvePrefilled(id),
      reject: (id: string) => mocks.reject(id),
    },
  };
});

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: mocks.toast }) };
});

const { SuggestionsSection } = await import("./suggestions-section");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PENDENTE: SuggestionAdminView = {
  id: "sug_1",
  userId: "u1",
  target: "SUPPORT",
  title: "Não consigo trocar a senha",
  body: "O e-mail de recuperação não chega.",
  status: "PENDING",
  githubIssueNumber: null,
  githubIssueUrl: null,
  handedOffAt: null,
  reviewedBy: null,
  reviewedAt: null,
  createdAt: "2026-12-23T12:00:00Z",
};

let container: HTMLDivElement;
let root: Root;

function montar(items: SuggestionAdminView[]) {
  mocks.adminList.mockResolvedValue(items);
  act(() => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <SuggestionsSection />
      </QueryClientProvider>,
    );
  });
}

const botao = (texto: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(texto));

async function esperar(condicao: () => boolean) {
  for (let turn = 0; turn < 100; turn += 1) {
    if (condicao()) return;
    await act(async () => {});
  }
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.adminList.mockReset();
  mocks.approve.mockReset();
  mocks.approvePrefilled.mockReset();
  mocks.reject.mockReset();
  mocks.toast.mockReset();
  mocks.open.mockReset();
  vi.spyOn(window, "open").mockImplementation((() => null) as never);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("SuggestionsSection", () => {
  it("sugestão de suporte abre o formulário privado e não chama a aprovação pública", async () => {
    mocks.approvePrefilled.mockResolvedValue({
      suggestion: { ...PENDENTE, status: "PUBLISHED", handedOffAt: "2026-12-23T15:00:00Z" },
      issueUrl: "https://github.com/org/private/issues/new?template=sugestao.yml&title=T&detalhe=D",
    });
    montar([PENDENTE]);
    await esperar(() => botao(texts.suggestions.admin.approvePrefilled) !== undefined);

    await act(async () => {
      botao(texts.suggestions.admin.approvePrefilled)?.click();
    });

    expect(mocks.approvePrefilled).toHaveBeenCalledWith("sug_1");
    expect(mocks.approve).not.toHaveBeenCalled();
    expect(window.open).toHaveBeenCalledWith(
      "https://github.com/org/private/issues/new?template=sugestao.yml&title=T&detalhe=D",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("sugestão pública continua aprovando e publicando pela API", async () => {
    mocks.approve.mockResolvedValue({ ...PENDENTE, target: "FRONTEND", status: "PUBLISHED" });
    montar([{ ...PENDENTE, target: "FRONTEND" }]);
    await esperar(() => botao(texts.suggestions.admin.approve) !== undefined);

    await act(async () => {
      botao(texts.suggestions.admin.approve)?.click();
    });

    expect(mocks.approve).toHaveBeenCalledWith("sug_1");
    expect(mocks.approvePrefilled).not.toHaveBeenCalled();
  });
});
