// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  detail: vi.fn(),
  mine: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useParams: () => ({ bankId: "bank_1" }),
  }),
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("@/lib/api", () => ({
  talentBanksApi: {
    detail: mocks.detail,
    mine: mocks.mine,
    requestEnrollment: vi.fn(),
    confirmEnrollment: vi.fn(),
    revokeEnrollment: vi.fn(),
    eraseEnrollment: vi.fn(),
  },
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@rede-enois/design-system/domain", () => ({
  TalentBankConsent: () => null,
  useTalentBankSharedFields: () => ({}),
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: vi.fn() }) };
});
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const { Route } = await import("./bancos-de-talentos.$bankId");
const BancaPage = (Route as unknown as { options: { component: () => React.JSX.Element } }).options
  .component;

describe("/bancos-de-talentos/$bankId", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const render = async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <BancaPage />
        </QueryClientProvider>,
      ),
    );
    await act(async () => new Promise<void>((done) => setTimeout(done, 0)));
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.detail.mockReset();
    mocks.mine.mockReset();
    mocks.mine.mockResolvedValue([]);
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

  it("diz que a banca não existe em vez de sugerir tentar de novo", async () => {
    mocks.detail.mockRejectedValue(new ApiError(404, "TALENT_BANK_NOT_FOUND", "sumiu"));

    await render();

    expect(host.textContent).toContain(texts.talentBanks.bankNotFound);
    expect(host.textContent).toContain(texts.talentBanks.bankNotFoundDescription);
    expect(host.textContent).not.toContain(texts.talentBanks.bankError);
    expect(host.querySelector("a")?.getAttribute("href")).toBe("/bancos-de-talentos");
    expect(host.querySelector("a")?.textContent).toBe(texts.talentBanks.openShowcase);
    expect(host.querySelector("button")).toBeNull();
  });

  it("mostra erro recuperável e refaz a consulta em falha de rede ou servidor", async () => {
    mocks.detail
      .mockRejectedValueOnce(new ApiError(500, "INTERNAL", "estourou"))
      .mockRejectedValueOnce(new ApiError(500, "INTERNAL", "estourou"));

    await render();

    expect(host.textContent).toContain(texts.talentBanks.bankError);
    expect(host.textContent).toContain(texts.root.error.description);
    const tentar = [...host.querySelectorAll("button")].find(
      (button) => button.textContent === texts.talentBanks.retry,
    );
    expect(tentar).toBeDefined();

    await act(async () => tentar!.click());
    await act(async () => new Promise<void>((done) => setTimeout(done, 0)));

    expect(mocks.detail).toHaveBeenCalledTimes(2);
  });
});
