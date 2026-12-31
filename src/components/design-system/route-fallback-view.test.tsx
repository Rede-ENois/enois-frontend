// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ invalidate: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ invalidate: mocks.invalidate }),
}));
vi.mock("@rede-enois/design-system/ui", () => ({
  EmptyState: ({
    title,
    description,
    children,
  }: {
    title: string;
    description?: string;
    children?: React.ReactNode;
  }) => (
    <section>
      <h1>{title}</h1>
      {description ? <p>{description}</p> : null}
      {children}
    </section>
  ),
  Button: ({ onClick, children }: { onClick?: () => void; children?: React.ReactNode }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  PageBackLink: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const { RouteFallbackView } = await import("./route-fallback-view");
const { FileQuestion } = await import("lucide-react");

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.invalidate.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const render = async (element: React.ReactNode) => {
  await act(async () => {
    root.render(element);
  });
};

describe("RouteFallbackView", () => {
  it("mostra título, descrição e o caminho de volta sem botão de tentar de novo quando não pede", async () => {
    await render(
      <RouteFallbackView
        icon={FileQuestion}
        title="Não encontrado"
        description="Sumiu."
        backHref="/feed"
        backLabel="Voltar"
      />,
    );

    expect(host.querySelector("h1")?.textContent).toBe("Não encontrado");
    expect(host.querySelector("p")?.textContent).toBe("Sumiu.");
    expect(host.querySelector("a")?.getAttribute("href")).toBe("/feed");
    expect(host.querySelector("a")?.textContent).toBe("Voltar");
    expect(host.querySelector("button")).toBeNull();
  });

  it("sem onRetry, o botão de tentar de novo invalida o roteador para rodar o loader", async () => {
    await render(
      <RouteFallbackView icon={FileQuestion} title="Não carregou" retryLabel="Tentar de novo" />,
    );

    await act(async () => {
      host.querySelector("button")?.click();
    });

    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
  });

  it("com onRetry, chama o retry da própria consulta em vez de invalidar o roteador", async () => {
    const onRetry = vi.fn();
    await render(
      <RouteFallbackView
        icon={FileQuestion}
        title="Não carregou"
        retryLabel="Tentar de novo"
        onRetry={onRetry}
      />,
    );

    await act(async () => {
      host.querySelector("button")?.click();
    });

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(mocks.invalidate).not.toHaveBeenCalled();
  });
});
