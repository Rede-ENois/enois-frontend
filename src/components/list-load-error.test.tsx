// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ListLoadError } from "./list-load-error";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("aviso de carga que falhou", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const render = (props: Parameters<typeof ListLoadError>[0]) =>
    act(() => root.render(<ListLoadError {...props} />));

  it("diz a mensagem, chama o retry e se desliga enquanto recarrega", () => {
    const onRetry = vi.fn();
    render({ message: "Não foi possível carregar.", retryLabel: "Tentar de novo", onRetry });
    expect(host.textContent).toContain("Não foi possível carregar.");

    const button = [...host.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Tentar de novo"),
    );
    expect(button).toBeTruthy();
    act(() => button!.click());
    expect(onRetry).toHaveBeenCalledTimes(1);

    render({
      message: "Não foi possível carregar.",
      retryLabel: "Tentar de novo",
      onRetry,
      retrying: true,
    });
    expect([...host.querySelectorAll("button")].every((b) => b.disabled)).toBe(true);
  });
});
