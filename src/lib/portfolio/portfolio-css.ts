/**
 * O teto de CSS do HTML gravado, em caracteres — o `MAX_CSS_INPUT` do `SafeHtml` no backend.
 *
 * Ele não é coberto pelo teto de HTML (`PAGE_HTML_MAX_LENGTH`): uma página abaixo de 200 mil pode
 * passar de 64 mil de CSS e o servidor recusa. A conta é a MESMA do servidor: os blocos `<style>`
 * e os `style="..."` somados, no documento inteiro — e o limite é inclusivo (exatamente 64 mil
 * passa). O número tem de bater com o backend: aqui ele avisa antes do envio, lá ele barra de
 * verdade.
 */
export const HTML_CSS_MAX_LENGTH = 64_000;

// Mesma régua do `splitStyles` do backend: `<style` seguido de `>`, `/` ou espaço — só a tag, para
// `<stylex>` não contar; e o bloco sem fechamento conta até o fim, como lá.
const STYLE_OPEN = /<style(?=[\s/>]|$)/gi;
const STYLE_CLOSE = /<\/style/gi;
// Mesmo regex do `STYLE_ATTRIBUTE` do `SafeHtml`, com o `i` dele.
const STYLE_ATTRIBUTE = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

/**
 * Quanto do HTML é CSS: o texto dos blocos `<style>` mais o valor dos `style="..."`, somados como
 * o backend soma. Passa do teto, a página é recusada no salvamento — e, sem o aviso aqui, quem
 * escreveu descobre isso só depois de publicar, com uma mensagem que falava de "CSS" sem dizer o
 * que fazer.
 *
 * O backend conta a folha já aparada (sem o `\n` que fecha cada bloco). Aqui o espaço no fim de um
 * bloco é contado: a diferença é de poucos caracteres e sempre para o lado de avisar antes.
 */
export function htmlCssLength(html: string): number {
  let total = 0;
  STYLE_OPEN.lastIndex = 0;
  let open: RegExpExecArray | null;
  while ((open = STYLE_OPEN.exec(html)) !== null) {
    const tagEnd = html.indexOf(">", open.index + open[0].length);
    if (tagEnd < 0) {
      continue;
    }
    const start = tagEnd + 1;
    STYLE_CLOSE.lastIndex = start;
    const close = STYLE_CLOSE.exec(html);
    total += close ? close.index - start : html.length - start;
  }
  STYLE_ATTRIBUTE.lastIndex = 0;
  let attribute: RegExpExecArray | null;
  while ((attribute = STYLE_ATTRIBUTE.exec(html)) !== null) {
    total += (attribute[1] ?? attribute[2] ?? "").length;
  }
  return total;
}

/** O CSS do HTML passou do que o servidor aceita (null quando cabe). */
export function htmlCssTooLong(html: string): number | null {
  const length = htmlCssLength(html);
  return length > HTML_CSS_MAX_LENGTH ? length : null;
}
