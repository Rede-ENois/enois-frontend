// @vitest-environment jsdom
import { act } from "react";

import { usePreferencesStore } from "@/stores/preferences.store";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  quadroKof: vi.fn(),
}));

vi.mock("@rede-enois/design-system/patterns", () => ({
  ORIGEM_KOF_PADRAO: {
    origem: "",
    caminhoQuadro: "/kof/kof-sandbox.html",
    caminhoRuntime: "/kof/kof-runtime.mjs",
    caminhoPacote: "/kof/pacote.json",
  },
  KofHtmlFrame: (props: Record<string, unknown>) => {
    mocks.quadroKof(props);
    return <div data-quadro="kof" />;
  },
}));

const { KofFrame } = await import("./kof-html-frame");

describe("KofFrame", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.quadroKof.mockClear();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  // O quadro busca `/kof/*` na origem do conteúdo, e o `KofHtmlFrame` não rende nada sem ela
  // (`ORIGEM_KOF_PADRAO` tem `origem: ""`): a origem da própria carregada aqui mantém o `/kof/`
  // que sai em `public/kof/`.
  it("entrega a origem da própria app ao quadro", async () => {
    await act(async () => root.render(<KofFrame html="<p>Olá</p>" title="Página" />));

    expect(mocks.quadroKof).toHaveBeenCalledWith(
      expect.objectContaining({
        html: "<p>Olá</p>",
        title: "Página",
        origem: expect.objectContaining({
          origem: window.location.origin,
          caminhoQuadro: "/kof/kof-sandbox.html",
          caminhoRuntime: "/kof/kof-runtime.mjs",
          caminhoPacote: "/kof/pacote.json",
        }),
      }),
    );
  });

  it("manda o tema do app para o quadro: o autor segue o app, não o sistema", async () => {
    usePreferencesStore.setState({ theme: "dark" });
    try {
      await act(async () => root.render(<KofFrame html="<p>Olá</p>" title="Página" />));
      expect(mocks.quadroKof).toHaveBeenCalledWith(expect.objectContaining({ theme: "dark" }));
    } finally {
      usePreferencesStore.setState({ theme: "light" });
    }
  });
});
