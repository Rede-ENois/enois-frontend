/**
 * O HTML do autor traz algum `<script type="text/kof">`? O backend preserva esses scripts em toda
 * superfície HTML (e descarta qualquer outro); o front decide pelo resultado se o HTML vai para o
 * quadro do Kof (que roda) ou para o quadro de leitura (que não roda nada).
 */
const ATRIBUTO_VALOR =
  /\s*type\s*=\s*(?:"\s*text\/kof\s*"|'\s*text\/kof\s*'|text\/kof(?=\s|\/?$))/i;

const TAG_BRUTA = /<script\b([^>]*)>/gi;

export function temKofScript(html: string | null | undefined): boolean {
  if (!html || !html.toLowerCase().includes("<script")) return false;
  // O parser é quem lê de verdade (`type=text/kof` sem aspas, `TYPE=" Text/Kof "`, atributos
  // repetidos): o texto bruto tenta primeiro e é só uma atalho em ambiente sem parser. A regex não
  // pode ter `g` nem `y`, porque o `test` avança o `lastIndex` e pularia a tag seguinte.
  for (const tag of html.matchAll(TAG_BRUTA)) {
    if (ATRIBUTO_VALOR.test(tag[1])) return true;
  }
  if (typeof DOMParser === "undefined") return false;
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return Array.from(doc.querySelectorAll("script")).some(
      (script) => script.getAttribute("type")?.trim().toLowerCase() === "text/kof",
    );
  } catch {
    return false;
  }
}
