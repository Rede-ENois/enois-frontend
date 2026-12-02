import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import type { PublicadaNoSeletor } from "@/types/components/emotes/publicada-no-seletor";

export type ListaDoSeletorProps = {
  /** Abriu/fechou de fora (o Radix do diálogo): o app acompanha. */
  onAbertoMudou: (open: boolean) => void;
  /** Escolheu uma figurinha: o código entra no texto. */
  onSelect: (code: string) => void;
  /** Escolheu uma das publicadas: ela sai da lista, e o endereço dos bytes só sai depois disso. */
  aoEscolherPublicada: (publicada: PublicadaNoSeletor) => void;
  /** Abriu o envio: a próxima abertura da lista é na aba da comunidade, com a nova na grade. */
  onEnviar: () => void;
  /** Aba aberta ao montar: o catálogo, ou a comunidade de volta ao envio. */
  abaInicial: "third" | "community";
  /**
   * O que a gaveta de envio já publicou: entra na frente da página da comunidade. O preparo traz
   * os bytes que subiram, e é com eles que a célula é desenhada — sem baixar do servidor uma imagem
   * que o navegador acabou de mandar.
   */
  publicadas: PublicadaNoSeletor[];
  /** Recebe a figurinha publicada pela gaveta: a lista a põe na frente e a linha a desenha. */
  aoPublicar: (figurinha: FigurinhaComunidade, preparo: PreparoDoArquivo) => void;
  /**
   * A figurinha publicada que a gaveta mostra abaixo do formulário, desenhada dos bytes enviados
   * (o endereço é o mesmo que a célula da lista usa). Sem ela a gaveta não mostra figurinha.
   */
  linhaPublicada?: { codigo: string; nome: string; imagem: string };
  /**
   * A gaveta de envio fechou sem publicar: a publicada que ela mostrava (o código da linha ao
   * abri-la) sai de cena.
   */
  onFormularioFechou: (codigoPublicado?: string) => void;
  /** A gaveta publicou: o que ela abriu mostrando não sai quando ela fecha. */
  aoPublicarNaGaveta: () => void;
  /** A gaveta fechou sem publicar: a linha que ela abriu mostrando é a que sai. */
  aoFecharAGaveta: (linhaAoAbrir?: string) => void;
  /** Quem fecha a lista é ela (o "Fechar"): fechar não tira a publicada da lista. */
  aoFechar: () => void;
  /** A lista fechou: a aba que estava à vista é por onde a próxima abertura começa. */
  aoFecharGaveta: (aba: "third" | "community") => void;
  /**
   * O seletor abre dentro de outro diálogo (o de reações): sem o foco preso nele, o tab não pula
   * para a reação de trás, e o formulário de envio, que vem por cima, recebe o foco.
   */
  protegido?: boolean;
};
