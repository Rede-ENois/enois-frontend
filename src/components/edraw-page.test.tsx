// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EdrawPage } from "./edraw-page";

vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/design-system/edraw-game-view", () => ({
  EdrawGame: () => <p>so o edraw</p>,
}));
vi.mock("@/components/daily-word", () => ({
  DailyWord: () => <p>palavras nao deveria aparecer</p>,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("tela própria do Édraw", () => {
  it("mostra só o Édraw, sem Palavras/Labirinto/Blocos", () => {
    act(() => root.render(<EdrawPage />));
    expect(host.textContent).toContain("so o edraw");
    expect(host.textContent).not.toContain("palavras nao deveria aparecer");
    expect(host.textContent).not.toMatch(/Labirinto|Blocos|Palavras/i);
    const back = host.querySelector('[data-testid="minigames-back-link"]');
    expect(back?.getAttribute("href")).toBe("/experiencias");
    expect(back?.textContent).toContain("Todas as brincadeiras");
  });
});
