import type { FigurinhaComunidade } from "./figurinha-comunidade";
import type { PreparoDoArquivo } from "./preparo-do-arquivo";

/**
 * O resultado de enviar uma figurinha: ela publicada, ou o código da recusa para a tela explicar.
 *
 * `preparo` traz os bytes que subiram — a mesma imagem que o servidor gravou. O envio é o único
 * momento em que o navegador já tem a figurinha sem baixá-la do servidor.
 */
export type PublicacaoFigurinha =
  | { ok: true; figurinha: FigurinhaComunidade; preparo: PreparoDoArquivo }
  | { ok: false; erro: string };
