// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { ModeratorPanelReportView } from "@/types/application/moderation/moderator-panel-report-view";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ModeratorReportsSection } from "./reports-section";

/**
 * A fila de denúncias do painel de moderação.
 *
 * <p>Sem extras (moderador comum, nenhum voto bloqueado) a fila é o `ReportsSection` do design
 * system. Com extras (admin, ou alguém que não pode votar nesta denúncia) o painel desenha a
 * mesma fila com os primitivos do DS, acrescentando o motivo do bloqueio e a faixa de ações de
 * administração — nenhum botão que o backend ignora (sem "motivo digitado" para punir).</p>
 */
const mocks = vi.hoisted(() => ({
  reports: vi.fn(),
  vote: vi.fn(),
  penalize: vi.fn(),
  warn: vi.fn(),
  deletePost: vi.fn(),
  removeCompany: vi.fn(),
  setPostTopic: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  moderationApi: { reports: mocks.reports, vote: mocks.vote },
}));
vi.mock("@/lib/api/reports-admin", () => ({
  reportsAdminApi: {
    penalize: mocks.penalize,
    warn: mocks.warn,
    deletePost: mocks.deletePost,
    removeCompany: mocks.removeCompany,
    setPostTopic: mocks.setPostTopic,
  },
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: mocks.toast }) };
});

const report = (
  id: string,
  extra: Partial<ModeratorPanelReportView> = {},
): ModeratorPanelReportView => ({
  reportId: id,
  targetType: "POST",
  targetId: `t-${id}`,
  reason: "SPAM",
  description: `descrição ${id}`,
  createdAt: "2026-12-20T15:30:00Z",
  reporter: "@denunciante",
  authorId: "u-9",
  author: "@autor",
  content: `conteúdo ${id}`,
  punishVotes: 0,
  dismissVotes: 0,
  myVote: null,
  quorum: 3,
  voteBlockedReason: null,
  ...extra,
});

describe("fila de denúncias do painel de moderação", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));
  const settleMuito = async () => {
    await settle();
    await settle();
  };

  const render = async (admin: boolean, onPendingCount?: (n: number) => void) => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <ModeratorReportsSection admin={admin} onPendingCount={onPendingCount} />
        </QueryClientProvider>,
      );
    });
    await settleMuito();
  };

  const botoes = (texto: string) =>
    [...document.body.querySelectorAll("button")].filter(
      (botao) => botao.textContent?.trim() === texto,
    );

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.reports.mockResolvedValue([report("r-1"), report("r-2")]);
    mocks.vote.mockResolvedValue({ message: "Voto registrado" });
    mocks.penalize.mockResolvedValue(undefined);
    mocks.warn.mockResolvedValue(undefined);
    mocks.deletePost.mockResolvedValue(undefined);
    mocks.removeCompany.mockResolvedValue(undefined);
    mocks.setPostTopic.mockResolvedValue({ postId: "t-r-1", topic: "GAMES" });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("moderador comum vê a fila pelo ReportsSection do design system e vota", async () => {
    const pending = vi.fn();
    await render(false, pending);

    expect(pending).toHaveBeenCalledWith(2);
    expect(document.body.textContent).toContain("conteúdo r-1");
    expect(document.body.textContent).not.toContain(texts.moderator.reports.adminActions);

    await act(async () => {
      botoes(texts.moderator.reports.punish)[0]?.click();
    });

    expect(mocks.vote).toHaveBeenCalledWith("r-1", "PUNISH");
  });

  it("voto recusado pelo servidor aparece como motivo no cartão, sem ação de admin", async () => {
    mocks.reports.mockResolvedValue([report("r-1", { voteBlockedReason: "AUTHOR_CANNOT_VOTE" })]);
    await render(false);

    expect(document.body.textContent).toContain(texts.moderator.reports.punish);
    const avisos = [...document.body.querySelectorAll("[role='status']")].map(
      (item) => item.textContent,
    );
    expect(
      avisos.some((texto) => texto?.includes(texts.errors.apiMessages.AUTHOR_CANNOT_VOTE)),
    ).toBe(true);
    const votar = document.body.querySelector("button[aria-pressed]") as HTMLButtonElement | null;
    expect(votar?.disabled).toBe(true);
    await act(async () => {
      votar?.click();
    });
    expect(mocks.vote).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain(texts.moderator.reports.adminActions);
  });

  it("admin vê a faixa de ações de administração e a confirmação chama a API certa", async () => {
    await render(true);

    expect(document.body.textContent).toContain(texts.moderator.reports.adminActions);
    expect(botoes(texts.moderator.reports.adminPenalize)).toHaveLength(2);

    await act(async () => {
      botoes(texts.moderator.reports.adminPenalize)[0]?.click();
    });
    await settle();

    const confirmar = botoes(texts.moderator.reports.adminPenalize).find(
      (botao) => botao.closest("[role='dialog']") !== null,
    );
    expect(confirmar).toBeDefined();
    await act(async () => {
      confirmar?.click();
    });
    await settleMuito();

    expect(mocks.penalize).toHaveBeenCalledWith("r-1");
  });

  it("moderador recategoriza um post denunciado pela fila", async () => {
    await render(false);

    expect(document.body.textContent).toContain(texts.moderator.reports.recategorizeTitle);
    const seletores = [...document.body.querySelectorAll("select")].filter((select) =>
      [...select.options].some((option) => option.value === "GAMES"),
    );
    const seletor = seletores[0] as HTMLSelectElement | undefined;
    expect(seletor).toBeDefined();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set?.call?.(
        seletor,
        "GAMES",
      );
      seletor!.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const aplicar = botoes(texts.moderator.reports.recategorizeApply)[0];
    expect(aplicar).toBeDefined();
    await act(async () => {
      aplicar?.click();
    });
    await settleMuito();

    expect(mocks.setPostTopic).toHaveBeenCalledWith("t-r-1", "GAMES");
    expect(mocks.toast).toHaveBeenCalledWith(texts.moderator.reports.recategorizeDone, "success");
  });

  it("a busca recorta a fila pelo conteúdo do cartão", async () => {
    await render(true);

    const busca = document.body.querySelector("input[type='search']") as HTMLInputElement | null;
    expect(busca).not.toBeNull();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(busca, "r-2");
      busca!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await settle();

    expect(document.body.textContent).toContain("conteúdo r-2");
    expect(document.body.textContent).not.toContain("conteúdo r-1");
  });
});
