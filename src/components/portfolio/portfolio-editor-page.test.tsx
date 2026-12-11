// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O teto de CSS do servidor é menor que o de HTML, e não é coberto por ele: uma página de 150 mil
 * caracteres pode passar de 64 mil de CSS. O editor recusa antes do envio — com o número e o que
 * ajustar — em vez de mandar a página e receber a recusa na resposta.
 */

const mocks = vi.hoisted(() => ({
  mine: vi.fn(),
  saveDraft: vi.fn(),
  editorDraft: undefined as (() => void) | undefined,
  editorOnChange: undefined as ((html: string) => void) | undefined,
}));

vi.mock("@/lib/api", () => ({
  portfolioApi: { mine: mocks.mine, saveDraft: mocks.saveDraft },
  projectsApi: { mine: vi.fn(async () => []) },
}));
vi.mock("@rede-enois/design-system/ui", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@rede-enois/design-system/domain", () => ({
  PortfolioEditor: (props: {
    error: string | null;
    onDraftChange: (html: string) => void;
    onSaveDraft: () => void;
  }) => {
    mocks.editorDraft = props.onSaveDraft;
    mocks.editorOnChange = props.onDraftChange;
    return (
      <div>
        {props.error && <p role="alert">{props.error}</p>}
        <button type="button" onClick={props.onSaveDraft}>
          salvar página
        </button>
      </div>
    );
  },
}));
vi.mock("@/components/post/sandboxed-html-frame", () => ({
  SandboxedHtmlFrame: () => <iframe title="prévia" />,
}));

const { PortfolioEditorPage } = await import("./portfolio-editor-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("editor da vitrine e o teto de CSS", () => {
  let root: Root;
  let host: HTMLDivElement;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  beforeEach(async () => {
    mocks.mine.mockReset();
    mocks.saveDraft.mockReset();
    mocks.mine.mockResolvedValue({ html: "", blocks: [], publishedVersion: 0, publishedAt: null });
    mocks.saveDraft.mockResolvedValue({
      html: "",
      blocks: [],
      publishedVersion: 0,
      publishedAt: null,
    });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <PortfolioEditorPage />
        </QueryClientProvider>,
      );
    });
    await settle();
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const type = (html: string) =>
    act(() => {
      mocks.editorOnChange?.(html);
    });

  it("com CSS acima do teto, não manda a página e diz o limite", async () => {
    await type(`<style>${"a{color:red}".repeat(6_000)}</style>`);
    await act(async () => {
      mocks.editorDraft?.();
    });
    await settle();

    expect(mocks.saveDraft).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("64.000");
  });

  it("o aviso some assim que a folha volta ao tamanho aceito, antes mesmo de salvar", async () => {
    await type(`<style>${"a{color:red}".repeat(6_000)}</style>`);
    await act(async () => {
      mocks.editorDraft?.();
    });
    await settle();
    expect(document.body.textContent).toContain("64.000");

    await type("<style>.a{color:red}</style>");

    expect(document.body.textContent).not.toContain("64.000");
    expect(mocks.saveDraft).not.toHaveBeenCalled();
  });

  it("soma folha e atributos: cada parte cabe, juntas não", async () => {
    const folha = `<style>${"a{color:red}".repeat(5_000)}</style>`;
    const atributo = `<p style="color:red;${"x".repeat(12_000)}">x</p>`;
    await type(folha);
    await act(async () => {
      mocks.editorDraft?.();
    });
    await settle();
    expect(mocks.saveDraft).toHaveBeenCalledTimes(1);

    mocks.saveDraft.mockClear();
    await type(`${folha}${atributo}`);
    await act(async () => {
      mocks.editorDraft?.();
    });
    await settle();
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("64.000");
  });

  it("com CSS que cabe, salva; o aviso some quando a folha volta ao tamanho aceito", async () => {
    await type(`<style>${"a{color:red}".repeat(6_000)}</style>`);
    await type("<style>.a{color:red}</style>");
    await act(async () => {
      mocks.editorDraft?.();
    });
    await settle();

    expect(mocks.saveDraft).toHaveBeenCalledWith("<style>.a{color:red}</style>");
    expect(document.body.textContent).not.toContain("64.000");
  });
});
