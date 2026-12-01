import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";

export type ListaDoSeletorProps = {
  /** Abriu/fechou de fora (o Radix do diálogo): o app acompanha. */
  onAbertoMudou: (open: boolean) => void;
  /** Escolheu uma figurinha: o código entra no texto. */
  onSelect: (code: string) => void;
  /** Abriu o envio: a próxima abertura da lista é na aba da comunidade, com a nova na grade. */
  onEnviar: () => void;
  /** Aba aberta ao montar: o catálogo, ou a comunidade de volta ao envio. */
  abaInicial: "third" | "community";
  /** O que a gaveta de envio já publicou: entra na frente da página da comunidade. */
  publicadas: FigurinhaComunidade[];
  /** Recebe a figurinha publicada pela gaveta, para a próxima abertura da lista. */
  aoPublicar: (figurinha: FigurinhaComunidade) => void;
  /**
   * O seletor abre dentro de outro diálogo (o de reações): sem o foco preso nele, o tab não pula
   * para a reação de trás, e o formulário de envio, que vem por cima, recebe o foco.
   */
  protegido?: boolean;
};
