import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";

export type ListaDoSeletorProps = {
  /** Abriu/fechou de fora (o Radix do diálogo): o app acompanha. */
  onAbertoMudou: (open: boolean) => void;
  /** Escolheu uma figurinha: o código entra no texto. */
  onSelect: (code: string) => void;
  /** Abriu o envio: a próxima abertura da lista é na aba da comunidade, com a nova na grade. */
  onEnviar: () => void;
  /** Aba aberta ao montar: o catálogo, ou a comunidade de volta ao envio. */
  abaInicial: "third" | "community";
  /**
   * O que a gaveta de envio já publicou: entra na frente da página da comunidade. O preparo traz
   * os bytes que subiram, e é com eles que a célula é desenhada — sem baixar do servidor uma imagem
   * que o navegador acabou de mandar.
   */
  publicadas: { figurinha: FigurinhaComunidade; preparo: PreparoDoArquivo }[];
  /** Recebe a figurinha publicada pela gaveta, para a próxima abertura da lista. */
  aoPublicar: (figurinha: FigurinhaComunidade, preparo: PreparoDoArquivo) => void;
  /**
   * A figurinha publicada que a gaveta mostra abaixo do formulário, desenhada dos bytes enviados
   * (o endereço é o mesmo que a célula da lista usa). Sem ela a gaveta não mostra figurinha.
   */
  linhaPublicada?: { codigo: string; nome: string; imagem: string };
  /** A gaveta de envio fechou sem publicar: a linha da publicada que ela mostrava sai de cena. */
  onFormularioFechou: (codigoPublicado?: string) => void;
  /** A publicada saiu da lista (a pessoa a escolheu): os bytes dela não seguram mais célula. */
  onEsquecer: (figurinha: FigurinhaComunidade) => void;
  /**
   * O seletor abre dentro de outro diálogo (o de reações): sem o foco preso nele, o tab não pula
   * para a reação de trás, e o formulário de envio, que vem por cima, recebe o foco.
   */
  protegido?: boolean;
};
