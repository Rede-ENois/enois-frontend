// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PalavrasPage } from "./palavras-page";

vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/daily-word", () => ({ DailyWord: () => <p>so o jogo de palavras</p> }));
vi.mock("@/components/design-system/edraw-game-view", () => ({
  EdrawGame: () => <p>edraw nao deveria aparecer</p>,
}));
vi.mock("@/components/daily-maze", () => ({
  DailyMaze: () => <p>labirinto nao deveria aparecer</p>,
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

describe("tela própria de Palavras", () => {
  it("mostra só o jogo de Palavras, sem Édraw nem Labirinto", () => {
    act(() => root.render(<PalavrasPage />));
    expect(host.textContent).toContain("so o jogo de palavras");
    expect(host.textContent).not.toContain("edraw nao deveria aparecer");
    expect(host.textContent).not.toContain("labirinto nao deveria aparecer");
    expect(host.textContent).not.toMatch(/Édraw|Labirinto|Blocos/i);
    const back = host.querySelector('[data-testid="minigames-back-link"]');
    expect(back?.getAttribute("href")).toBe("/experiencias");
    expect(back?.textContent).toContain("Todas as brincadeiras");
  });
});
