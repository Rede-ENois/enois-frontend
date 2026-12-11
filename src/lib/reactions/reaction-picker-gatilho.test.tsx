// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { instalarGatilho } from "./reaction-picker-gatilho";

// jsdom não tem `PointerEvent`; o que importa é o `type` que o listener vê.
class PointerEventFalso extends MouseEvent {
  constructor(tipo: string, init: MouseEventInit = {}) {
    super(tipo, init);
  }
}
(globalThis as { PointerEvent: typeof MouseEvent }).PointerEvent = PointerEventFalso;

/**
 * O clique do mouse no gatilho abria a lista e o clique a fechava de novo: o hover já tinha ligado o
 * popover, e o clique invertia. Com a lista aberta o clique do mouse é engolido; fechada, ele é o
 * clique de sempre do `PopoverTrigger`. Pelo toque não há hover: o clique segue abrindo e fechando.
 *
 * O gatilho aqui é um botão como o do Radix: o `pointerdown` diz que vai abrir no `click`, e o
 * `click` inverte o `open` (é o que o popover faz).
 */
const estado = (el: HTMLElement) => el.getAttribute("data-state");

function montar() {
  const gatilho = document.createElement("button");
  gatilho.type = "button";
  gatilho.setAttribute("aria-haspopup", "dialog");
  gatilho.setAttribute("data-state", "closed");
  gatilho.textContent = "Reagir";
  gatilho.addEventListener(
    "pointerdown",
    () => {
      /* o Radix marca aqui que um popup vai abrir no clique */
    },
    true,
  );
  gatilho.addEventListener("click", (evento) => {
    if (evento.defaultPrevented) return;
    gatilho.setAttribute("data-state", estado(gatilho) === "open" ? "closed" : "open");
  });
  document.body.append(gatilho);
  return gatilho;
}

let desinstalar: () => void = () => {};

beforeEach(() => {
  desinstalar = instalarGatilho();
});

afterEach(() => {
  desinstalar();
  document.body.innerHTML = "";
});

describe("instalarGatilho", () => {
  it("com o mouse, o clique num gatilho fechado abre como sempre", () => {
    const gatilho = montar();
    gatilho.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, detail: 0 }));
    gatilho.click();
    expect(estado(gatilho)).toBe("open");
  });

  it("com a lista aberta, o clique do mouse no gatilho não fecha", () => {
    const gatilho = montar();
    gatilho.setAttribute("data-state", "open");
    gatilho.click();
    expect(estado(gatilho)).toBe("open");
  });

  it("no toque, o clique segue abrindo e fechando", () => {
    const original = window.matchMedia;
    vi.stubGlobal("matchMedia", (consulta: string) => ({
      matches: false,
      media: consulta,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
    try {
      const gatilho = montar();
      gatilho.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      expect(estado(gatilho)).toBe("open");
      gatilho.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      expect(estado(gatilho)).toBe("closed");
    } finally {
      vi.stubGlobal("matchMedia", original);
    }
  });
});
