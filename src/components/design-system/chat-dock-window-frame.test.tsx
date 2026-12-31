// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChatDockWindowFrame } from "./chat-dock-window-frame";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("moldura da mini-janela do chat", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const renderFrame = (props: Partial<React.ComponentProps<typeof ChatDockWindowFrame>> = {}) =>
    act(() =>
      root.render(
        <ChatDockWindowFrame
          loading={false}
          minimized={false}
          title="Ana"
          onMinimize={vi.fn()}
          onRestore={vi.fn()}
          onClose={vi.fn()}
          {...props}
        >
          <p>Conversa aberta</p>
        </ChatDockWindowFrame>,
      ),
    );

  const buttonByLabel = (label: string) =>
    host.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null;

  it("minimizar recolhe a janela numa barra compacta e restaurar volta com a conversa", async () => {
    const onMinimize = vi.fn();
    const onRestore = vi.fn();
    await renderFrame({ onMinimize, onRestore });

    await act(async () => buttonByLabel(texts.messages.chatMinimize)?.click());
    expect(onMinimize).toHaveBeenCalledTimes(1);

    await renderFrame({ minimized: true, onMinimize, onRestore });
    expect(host.textContent).toContain("Ana");
    expect(host.textContent).not.toContain("Conversa aberta");

    await act(async () => buttonByLabel(texts.messages.chatRestore)?.click());
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it("minimizada ainda permite fechar a conversa", async () => {
    const onClose = vi.fn();
    await renderFrame({ minimized: true, onClose });

    await act(async () => buttonByLabel("Fechar")?.click());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
