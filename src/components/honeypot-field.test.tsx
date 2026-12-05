// @vitest-environment jsdom
import { act, createElement } from "react";
import type { ReactNode } from "react";

import type { ValorDoCampoArmadilha } from "@/types/components/honeypot/valor-do-campo-armadilha";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HoneypotField, armHoneypot } from "./honeypot-field";

/**
 * O campo-armadilha tem de existir no formulário REAL montado pelo componente — não só numa
 * função que, dada uma caixa, coloca um valor nela. Estes testes montam o `<form>` do app dentro
 * do `HoneypotField`, acham o `<input>` na tela e disparam o envio como o bot faria.
 */
describe("HoneypotField", () => {
  let root: Root;
  let host: HTMLDivElement;
  const save = vi.fn<ValorDoCampoArmadilha>();

  const montar = async (children: ReactNode) =>
    act(async () =>
      root.render(createElement(HoneypotField as never, { onSubmit: save, children } as never)),
    );

  const enviar = () =>
    act(async () => {
      host
        .querySelector("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    save.mockClear();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  it("o <form> do app ganha o campo invisível de verdade", async () => {
    await montar(
      createElement(
        "form",
        { "aria-label": "composer" },
        createElement("textarea", { name: "content" }),
      ),
    );
    const field = host.querySelector<HTMLInputElement>(
      'input[name="website"][data-honeypot-field]',
    );
    expect(field).not.toBeNull();
    expect(field!.hidden).toBe(true);
    expect(field!.tabIndex).toBe(-1);
  });

  it("gente envia com o campo vazio; o envio de dentro continua chegando", async () => {
    const interno = vi.fn((event: Event) => event.preventDefault());
    await montar(
      createElement("form", { onSubmit: interno }, createElement("textarea", { name: "content" })),
    );
    await enviar();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[1]).toBe("");
    expect(interno).toHaveBeenCalledTimes(1);
  });

  it("quem preencheu o campo invisível chega no envio com o valor (é o que o backend bane)", async () => {
    await montar(createElement("form", {}, createElement("textarea", { name: "content" })));
    const field = host.querySelector<HTMLInputElement>("[data-honeypot-field]")!;
    expect(armHoneypot(host.querySelector("form"))).toBeUndefined();
    expect(field.value).toBe("https://bot.example/preenchido");
    await enviar();
    expect(save).toHaveBeenCalledWith(expect.anything(), "https://bot.example/preenchido");
  });

  it("formulário sem <form> e envio sem onSubmit não quebram", async () => {
    await act(async () => root.render(createElement("div", { "aria-label": "sem form" })));
    expect(host.querySelector("[data-honeypot-field]")).toBeNull();
    expect(() => armHoneypot(null)).not.toThrow();
  });
});
