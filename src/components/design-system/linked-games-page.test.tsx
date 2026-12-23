// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A página "Jogos vinculados" (#514): lista os jogos que guardam progresso na conta e desfaz o
 * vínculo de cada um. Desvincular é destrutivo (apaga o progresso guardado), então o teste também
 * confirma que a falha da API avisa em vez de fingir sucesso.
 */

const mocks = vi.hoisted(() => ({
  linked: vi.fn(),
  unlink: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));
vi.mock("@/lib/api", () => ({ gamesApi: { linked: mocks.linked, unlink: mocks.unlink } }));
vi.mock("@/lib/use-auth", () => ({ isAuthenticated: () => true, useIsAuthenticated: () => true }));
vi.mock("@rede-enois/design-system/ui", () => ({
  useToast: () => ({ toast: mocks.toast }),
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
  EmptyState: ({ title }: { title: string }) => <p>{title}</p>,
  LoadingState: () => <p>carregando</p>,
}));

const { LinkedGamesPage } = await import("./linked-games-page");

let root: Root;
let host: HTMLDivElement;
let client: QueryClient;

const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

const render = async () => {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <LinkedGamesPage />
      </QueryClientProvider>,
    );
  });
  await settle();
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("confirm", () => true);
  mocks.linked.mockReset();
  mocks.unlink.mockReset();
  mocks.toast.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("Jogos vinculados", () => {
  it("lista os jogos vinculados e desvincula pelo botão", async () => {
    mocks.linked.mockResolvedValue([
      { id: "g1", slug: "corrida", title: "Corrida no Cerrado", cover: null, url: "https://a" },
    ]);
    mocks.unlink.mockResolvedValue({ gameId: "g1", vinculado: false });
    await render();

    expect(document.body.textContent).toContain("Corrida no Cerrado");
    const button = [...document.body.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Desvincular Corrida no Cerrado"),
    );
    expect(button).toBeDefined();
    await act(async () => button!.click());
    await settle();
    expect(mocks.unlink).toHaveBeenCalledWith("g1");
    expect(mocks.toast).toHaveBeenCalledWith(texts.games.game.linkedGames.unlinked, "success");
    expect(mocks.linked).toHaveBeenCalledTimes(2);
  });

  it("lista vazia mostra o convite", async () => {
    mocks.linked.mockResolvedValue([]);
    await render();
    expect(document.body.textContent).toContain(texts.account.linkedGames.empty);
  });

  it("falha ao desvincular avisa e mantém o jogo na lista", async () => {
    mocks.linked.mockResolvedValue([
      { id: "g1", slug: "corrida", title: "Corrida no Cerrado", cover: null, url: "https://a" },
    ]);
    mocks.unlink.mockRejectedValue(new Error("falhou"));
    await render();

    const button = [...document.body.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Desvincular Corrida no Cerrado"),
    );
    await act(async () => button!.click());
    await settle();
    expect(mocks.toast).toHaveBeenCalledWith(texts.games.game.linkedGames.unlinkError, "error");
    expect(document.body.textContent).toContain("Corrida no Cerrado");
  });
});
