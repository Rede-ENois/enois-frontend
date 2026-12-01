import { describe, expect, it } from "vitest";

import { HTML_CSS_MAX_LENGTH, htmlCssLength, htmlCssTooLong } from "./portfolio-css";

/**
 * A conta do CSS da página, pela régua do `SafeHtml` do backend: os blocos `<style>` e os
 * `style=""` SOMADOS no documento inteiro, com o limite inclusivo. É ela que avisa antes do envio
 * que o servidor vai recusar.
 */
describe("CSS da página do portfólio", () => {
  it("soma os blocos <style> e os style de atributo", () => {
    expect(htmlCssLength('<style>.a{color:red}</style><p style="margin:0">x</p>')).toBe(
      ".a{color:red}".length + "margin:0".length,
    );
  });

  it("conta o bloco sem fechamento até o fim, como o backend", () => {
    expect(htmlCssLength("<style>.a{color:red}")).toBe(".a{color:red}".length);
  });

  it("não confunde <stylex> com <style>", () => {
    expect(htmlCssLength("<stylex>.a{}</stylex>")).toBe(0);
  });

  it("soma folha e atributos: cada um sozinho cabe, juntos passam", () => {
    const folha = "a{color:red}".repeat(5_000);
    const atributos = `color:red;${"x".repeat(12_000)}`;
    expect(folha.length).toBeLessThan(HTML_CSS_MAX_LENGTH);
    expect(atributos.length).toBeLessThan(HTML_CSS_MAX_LENGTH);
    expect(htmlCssTooLong(`<style>${folha}</style>`)).toBeNull();
    expect(htmlCssTooLong(`<p style="${atributos}">x</p>`)).toBeNull();
    expect(htmlCssTooLong(`<style>${folha}</style><p style="${atributos}">x</p>`)).not.toBeNull();
  });

  it("aceita exatamente o limite e recusa um caractere acima", () => {
    expect(htmlCssTooLong(`<style>${"a".repeat(HTML_CSS_MAX_LENGTH)}</style>`)).toBeNull();
    expect(htmlCssTooLong(`<style>${"a".repeat(HTML_CSS_MAX_LENGTH + 1)}</style>`)).toBe(
      HTML_CSS_MAX_LENGTH + 1,
    );
  });
});
