import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";

/** Uma figurinha publicada nesta sessão do seletor: a que o servidor devolveu e os bytes enviados. */
export type PublicadaNoSeletor = { figurinha: FigurinhaComunidade; preparo: PreparoDoArquivo };
