/**
 * O teto de CSS do HTML gravado, em caracteres — o mesmo `MAX_CSS_INPUT` do `SafeHtml` no backend.
 *
 * Ele não é coberto pelo teto de HTML (`PAGE_HTML_MAX_LENGTH`): uma página abaixo de 200 mil pode
 * passar de 64 mil de CSS e o servidor recusa. O número tem de bater com o backend: aqui ele avisa
 * antes do envio, lá ele barra de verdade.
 */
export const HTML_CSS_MAX_LENGTH = 64_000;

// Mesma régua do `splitStyles`/`isStyleOpen` do backend: `<style` seguido de `>`, `/` ou espaço —
// `stricter` que a tag, para `<stylex>` não contar e `<style>` sem fechamento contar até o fim.
const STYLE_OPEN = /<style(?=[\s/>]|$)/gi;
const STYLE_CLOSE = /<\/style/gi;
const STYLE_ATTRIBUTE = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

/**
 * Quanto do HTML é CSS: o texto dos blocos `<style>` mais o valor dos `style="..."`, como o
 * backend conta. Passa do teto, a página é recusada no salvamento — e, sem o aviso aqui, quem
 * escreveu descobre isso só depois de publicar, com uma mensagem que falava de "CSS" sem dizer
 * o que fazer.
 */
export function htmlCssLength(html: string): number {
  let total = 0;
  for (const open of html.matchAll(STYLE_OPEN)) {
    const tagEnd = html.indexOf(">", (open.index ?? 0) + open[0].length);
    if (tagEnd < 0) {
      continue;
    }
    const start = tagEnd + 1;
    const close = html.slice(start).search(STYLE_CLOSE);
    total += close < 0 ? html.length - start : close;
  }
  for (const attribute of html.matchAll(STYLE_ATTRIBUTE)) {
    total += (attribute[1] ?? attribute[2] ?? "").length;
  }
  return total;
}

/** O CSS do HTML passou do que o servidor aceita (null quando cabe). */
export function htmlCssTooLong(html: string): number | null {
  const length = htmlCssLength(html);
  return length > HTML_CSS_MAX_LENGTH ? length : null;
}
