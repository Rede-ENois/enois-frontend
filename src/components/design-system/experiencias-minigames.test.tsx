// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ExperienciasMinigames } from "./experiencias-minigames";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("experiências interativas", () => {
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

  const render = () => act(() => root.render(<ExperienciasMinigames />));
  const clickText = async (text: string) => {
    await act(async () => {
      const button = [...host.querySelectorAll("button")].find((item) =>
        item.textContent?.includes(text),
      );
      button?.click();
    });
  };

  it("lista as quatro experiências e abre cada uma", async () => {
    await render();
    expect(host.textContent).toContain("Senha do Inferno");
    expect(host.textContent).toContain("Mistureba");
    expect(host.textContent).toContain("Torrar Tudo");
    expect(host.textContent).toContain("Na Mosca");
    expect(host.textContent).toContain("E Agora, José?");
    expect(host.textContent).toContain("Tá Ligado?");
    expect(host.textContent).toContain("Que Loucura!");
    expect(host.textContent).toContain("Mete Marcha");
    expect(host.textContent).toContain("Boa Sorte Aí");
    expect(host.textContent).toContain("Boca Livre");
    expect(host.textContent).toContain("Deu Ruim");
    expect(host.textContent).toContain("Se Vira!");
    expect(host.textContent).toContain("Sem Caô");
    expect(host.textContent).toContain("Tá Quente / Tá Frio");
    expect(host.textContent).toContain("Vale a Pena?");

    await clickText("Torrar Tudo");
    expect(host.textContent).toContain("Começar torrada");
    await clickText("Voltar");
    await clickText("Na Mosca");
    expect(host.textContent).toContain("Clique para começar");
  });

  it("abre a Senha do Inferno com a primeira regra visível", async () => {
    await render();
    await clickText("Senha do Inferno");
    expect(host.textContent).toContain("Pelo menos 6 caracteres");
    expect(host.textContent).toContain("Testar senha");
  });
});
