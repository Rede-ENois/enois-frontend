import { describe, expect, it } from "vitest";

import { HTML_CSS_MAX_LENGTH, htmlCssLength, htmlCssTooLong } from "./portfolio-css";

/**
 * A conta do CSS da página, pela mesma régua do `SafeHtml` do backend: os blocos `<style>` e os
 * `style=""`. É ela que avisa antes do envio que o servidor vai recusar.
 */
describe("CSS da página do portfólio", () => {
  it("soma os blocos <style> e os style de atributo", () => {
    expect(htmlCssLength('<style>.a{color:red}</style><p style="margin:0">x</p>')).toBe(
      ".a{color:red}".length + "margin:0".length,
    );
  });

  it("conta o bloco sem fechamento até o fim, como o shell que o testa", () => {
    expect(htmlCssLength("<style>.a{color:red}")).toBe(".a{color:red}".length);
  });

  it("não confunde <stylex> com <style>", () => {
    expect(htmlCssLength("<stylex>.a{}</stylex>")).toBe(0);
  });

  it("aceita o CSS no limite e recusa acima dele", () => {
    const folha = "a{color:red}".repeat(5_000);
    expect(folha.length).toBeLessThan(HTML_CSS_MAX_LENGTH);
    const html = `<style>${folha}</style>`;
    expect(htmlCssTooLong(html)).toBeNull();
    expect(
      htmlCssTooLong(`${html}<p style="color:red;background:${"x".repeat(12_000)}">x</p>`),
    ).not.toBeNull();
  });
});
