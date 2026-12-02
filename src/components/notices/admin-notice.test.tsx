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
  it("não põe o rótulo 'Aviso' ao lado do HTML que o admin publicou", async () => {
    await renderizar();

    const quadro = host.querySelector("iframe");
    expect(quadro).toBeTruthy();
    // O conteúdo do aviso é o HTML do autor, dentro do quadro isolado (o jsdom não desenha o
    // `srcdoc`); a faixa não tem texto do app, só o botão de fechar.
    expect(quadro?.getAttribute("srcdoc")).toContain("RETROSPECTIVA É NÓIS 2026");
    const fechar = host.querySelector("button");
    expect(fechar?.getAttribute("aria-label")).toBe(texts.notices.close);
    expect(host.textContent?.trim()).toBe("");
  });
});
