// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ExperienciasGameFicha } from "./experiencias-game-ficha";

let host: HTMLDivElement;
let root: Root;

function render(props: React.ComponentProps<typeof ExperienciasGameFicha>) {
  act(() => root.render(<ExperienciasGameFicha {...props} />));
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("wrapper da ficha do jogo", () => {
  it("mostra recompensa, risco e créditos para um jogo com perda", () => {
    render({
      game: "eco",
      goal: 600,
      rewardLabel: "5 faíscas",
      lossPerMistakeLabel: "2 faíscas",
      lossFree: false,
    });
    const ficha = host.querySelector('[data-testid="experiencias-ficha"]');
    expect(ficha).not.toBeNull();
    expect(ficha?.textContent).toContain("Eco");
    expect(ficha?.textContent).toContain("Memória");
    expect(ficha?.textContent).toContain("Prêmio: 5 faíscas · meta 600");
    expect(ficha?.textContent).toContain("Risco: 2 faíscas por erro");
    expect(ficha?.textContent).toContain("Créditos e licenças");
    expect(ficha?.textContent).toContain("Autoria própria");
    expect(ficha?.textContent).toContain("SVG/CSS e sons sintetizados em WebAudio");
  });

  it("mostra jogo sem risco para o Na Mosca e omite recompensa enquanto as regras não chegam", () => {
    render({
      game: "na_mosca",
      goal: 0,
      rewardLabel: "",
      lossPerMistakeLabel: "0 faíscas",
      lossFree: true,
    });
    const ficha = host.querySelector('[data-testid="experiencias-ficha"]');
    expect(ficha?.textContent).toContain("Sem risco de faíscas");
    expect(ficha?.textContent).not.toContain("Prêmio:");
    expect(host.querySelector('[data-testid="experiencias-ficha-reward"]')).toBeNull();
  });
});
