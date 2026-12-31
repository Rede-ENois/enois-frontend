// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  review: vi.fn(),
  removeCompany: vi.fn(),
  ban: vi.fn(),
  penalize: vi.fn(),
  warn: vi.fn(),
  deletePost: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  useParams: () => ({ reportId: "report_1" }),
  useSearch: () => ({}),
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("@/lib/api/reports-admin", () => ({
  reportsAdminApi: {
    review: mocks.review,
    removeCompany: mocks.removeCompany,
    ban: mocks.ban,
    penalize: mocks.penalize,
    warn: mocks.warn,
    deletePost: mocks.deletePost,
  },
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const { Route } = await import("./moderacao.$reportId");
const Revisao = (Route as unknown as { options: { component: () => React.JSX.Element } }).options
  .component;

const review = (overrides: Record<string, unknown> = {}) => ({
  report: {
    id: "report_1",
    reason: "ABUSE",
    targetType: "CALL",
    targetId: "call_1",
    status: "PENDING",
    description: null,
  },
  reporter: "Quem denunciou",
  authorId: "author_1",
  author: "Quem foi denunciado",
  content: "Relato da denúncia",
  call: {
    callId: "call_1",
    reportedUserId: "author_1",
    participants: ["Quem denunciou", "Quem foi denunciado"],
    mediaId: null,
    reportedAt: "2026-11-03T12:00:00Z",
  },
  media: null,
  ...overrides,
});

describe("/moderacao/$reportId — denúncia de chamada", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  const render = async (payload: Record<string, unknown>) => {
    mocks.review.mockResolvedValue(payload);
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Revisao />
        </QueryClientProvider>,
      ),
    );
    await settle();
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    Object.values(mocks).forEach((mock) => mock.mockReset());
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  it("mostra quando a denúncia foi feita, junto da captura", async () => {
    await render(review());

    // A hora vem do servidor (reportedAt) e é formatada pelo utilitário único da app.
    expect(host.textContent).toContain("Denúncia feita em");
    expect(host.textContent).toMatch(/\d{2}\/\d{2}\/\d{4}/);
  });

  it("não inventa horário quando o servidor não manda reportedAt", async () => {
    await render(review({ call: null }));

    expect(host.textContent).not.toContain("Denúncia feita em");
  });

  const renderError = async (error: unknown) => {
    mocks.review.mockRejectedValue(error);
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Revisao />
        </QueryClientProvider>,
      ),
    );
    await settle();
    await settle();
  };

  it("diz que a denúncia não existe em vez de culpar a sessão de admin", async () => {
    await renderError(new ApiError(404, "REPORT_NOT_FOUND", "não encontrada"));

    expect(host.textContent).toContain(texts.moderacaoReview.notFound);
    expect(host.textContent).toContain(texts.moderacaoReview.notFoundDescription);
    expect(host.textContent).not.toContain(texts.moderacaoReview.forbidden);
    expect(host.querySelector("a")?.getAttribute("href")).toBe("/moderacao");
    expect(host.querySelector("button")).toBeNull();
  });

  it("mostra o aviso de sessão sem admin quando a API responde 403", async () => {
    await renderError(new ApiError(403, "FORBIDDEN", "sem admin"));

    expect(host.textContent).toContain(texts.moderacaoReview.forbidden);
    expect(host.textContent).not.toContain(texts.moderacaoReview.notFound);
    expect(host.querySelector("button")).toBeNull();
  });

  it("trata falha de carregamento como erro recuperável e refaz a consulta", async () => {
    mocks.review
      .mockRejectedValueOnce(new ApiError(500, "INTERNAL", "estourou"))
      .mockResolvedValueOnce(review());
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Revisao />
        </QueryClientProvider>,
      ),
    );
    await settle();
    await settle();

    expect(host.textContent).toContain(texts.root.error.title);
    const tentar = [...host.querySelectorAll("button")].find(
      (button) => button.textContent === texts.root.error.retry,
    );
    expect(tentar).toBeDefined();

    await act(async () => tentar!.click());
    await settle();
    await settle();

    expect(mocks.review).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain("Denúncia feita em");
  });
});
