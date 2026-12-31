// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ExperienciasMinigames } from "./experiencias-minigames";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("experiências interativas reconstruídas", () => {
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
  const open = async (title: string) => {
    await render();
    await act(async () => {
      const button = [...host.querySelectorAll("button")].find((item) =>
        item.textContent?.includes(title),
      );
      button?.click();
    });
  };

  it("lista as 8 experiências com objetivo", async () => {
    await render();
    for (const title of [
      "Mistureba",
      "Senha do Inferno",
      "Na Mosca",
      "Torrar Tudo",
      "Mete Marcha",
      "Tá Ligado?",
      "Deu Ruim",
      "Tá Quente / Tá Frio",
    ]) {
      expect(host.textContent).toContain(title);
    }
    expect(host.textContent).not.toContain("Boa Sorte Aí");
    expect(host.textContent).toContain("Errar custa");
  });

  it("abre Mistureba e cobra combustível ao errar uma mistura", async () => {
    await open("Mistureba");
    await act(async () => {
      [...host.querySelectorAll("button")]
        .find((item) => item.textContent?.trim() === "Agua")
        ?.click();
    });
    await act(async () => {
      [...host.querySelectorAll("button")]
        .find((item) => item.textContent?.trim() === "Fogo")
        ?.click();
    });
    await act(async () => {
      [...host.querySelectorAll("button")]
        .find((item) => item.textContent?.includes("Misturar"))
        ?.click();
    });
    expect(host.textContent).toContain("Descobriu Vapor");
    expect(host.textContent).toContain("combustível 9/10");
  });

  it("abre Torrar Tudo com orçamento e ofertas", async () => {
    await open("Torrar Tudo");
    expect(host.textContent).toContain("saldo R$ 100");
    expect(host.textContent).toContain("felicidade");
  });
});
