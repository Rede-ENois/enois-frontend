// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  quadroKof: vi.fn(),
  quadroLeitura: vi.fn(),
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
  SandboxedHtmlFrame: (props: Record<string, unknown>) => {
    mocks.quadroLeitura(props);
    return <div data-quadro="leitura" />;
  },
}));

const { SandboxedHtmlFrame } = await import("./sandboxed-html-frame");

const PAGINA_KOF = `<h1>Teste KofScript</h1>
<script type="text/kof">
main() {
    println("Olá, Énóis!")
}
</script>`;

describe("SandboxedHtmlFrame", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.quadroKof.mockClear();
    mocks.quadroLeitura.mockClear();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  // Todas as superfícies HTML do app (bio, capa, banner, blog, projeto, portfólio, aviso, prévia)
  // passam por aqui: o quadro do Kof entra sozinho quando o HTML traz o script, sem cada chamador
  // saber disso.
  it("HTML com <script type=text/kof> vai para o quadro do Kof", async () => {
    await act(async () => root.render(<SandboxedHtmlFrame html={PAGINA_KOF} title="Página" />));

    expect(mocks.quadroLeitura).not.toHaveBeenCalled();
    expect(mocks.quadroKof).toHaveBeenCalledWith(
      expect.objectContaining({
        html: PAGINA_KOF,
        title: "Página",
        origem: expect.objectContaining({ origem: window.location.origin }),
      }),
    );
    expect(host.querySelector("[data-quadro=kof]")).not.toBeNull();
  });

  it("sem o script, o quadro de leitura de sempre recebe tema e modo lite do app", async () => {
    await act(async () => root.render(<SandboxedHtmlFrame html="<div>capa</div>" title="Capa" />));

    expect(mocks.quadroKof).not.toHaveBeenCalled();
    expect(mocks.quadroLeitura).toHaveBeenCalledWith(
      expect.objectContaining({
        html: "<div>capa</div>",
        title: "Capa",
        theme: expect.any(String),
        themeStyleElementId: expect.any(String),
        lite: false,
      }),
    );
  });
});
