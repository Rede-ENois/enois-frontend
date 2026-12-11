// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { AdminNotice } from "@/types/application/notices/admin-notice";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AdminNoticeBanner } from "./admin-notice";

// A faixa compõe o modo lite e o tema (o quadro isolado recebe os dois); no jsdom eles não entram.
vi.mock("@/lib/use-lite-mode", () => ({ useLiteMode: () => false }));
vi.mock("@/stores/preferences.store", () => ({
  usePreferencesStore: (seletor: (estado: { theme: string }) => unknown) =>
    seletor({ theme: "dark" }),
}));

const aviso: AdminNotice = {
  id: "aviso-1",
  title: "Retrospectiva É Nóis 2026",
  bodyHtml:
    "<h2>RETROSPECTIVA É NÓIS 2026</h2><p>Alguns usuários ainda estão sendo contabilizados.</p>",
  surface: "BANNER",
  publishedAt: "2026-12-02T10:00:00Z",
  updatedAt: "2026-12-02T10:00:00Z",
};

vi.mock("./use-admin-notice", () => ({ useAdminNotice: () => aviso }));

let root: Root | null = null;
let host: HTMLDivElement;

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  root = null;
});

async function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root?.render(
      <QueryClientProvider client={client}>
        <AdminNoticeBanner />
      </QueryClientProvider>,
    );
  });
}

describe("faixa do aviso", () => {
  it("é só o HTML que o admin publicou: sem rótulo, sem botão de fechar e sem moldura", async () => {
    await renderizar();

    const quadro = host.querySelector("iframe");
    expect(quadro).toBeTruthy();
    // O conteúdo do aviso é o HTML do autor, dentro do quadro isolado (o jsdom não desenha o
    // `srcdoc`); a faixa não tem texto do app nem botão.
    expect(quadro?.getAttribute("srcdoc")).toContain("RETROSPECTIVA É NÓIS 2026");
    expect(host.querySelector("button")).toBeNull();
    // Sem borda, fundo ou cantos do app: só o quadro transparente em cima da página.
    expect(host.querySelector("iframe")?.className).toContain("border-0 bg-transparent");
  });

  it("o quadro é a faixa inteira", async () => {
    await renderizar();

    // O quadro já nasce `w-full`: a faixa não tem coluna lateral nem largura máxima própria.
    expect(host.querySelector("iframe")?.className).toContain("w-full");
    expect(host.querySelector("iframe")?.className).not.toContain("h-12");
  });
});
