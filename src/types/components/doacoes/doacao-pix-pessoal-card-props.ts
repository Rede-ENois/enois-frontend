import type { DoacaoPixView } from "@/types/application/doacoes/doacao-pix-view";

export type DoacaoPixPessoalCardProps = {
  /** `null` enquanto a conta ainda não foi consultada; o card não afirma selo sem saber. */
  apoiador: boolean | null;
  codigo: DoacaoPixView | null;
  qrCodeDataUrl: string | null;
  valorCents: number | null;
  observacao: string;
  imageUrl: string | null;
  uploading: boolean;
  ticketId: string | null;
  erro: string | null;
  erroEnvio: string | null;
  abrindo: boolean;
  enviando: boolean;
  copiado: boolean;
  onValorChange: (centavos: number | null) => void;
  onAbrir: () => void;
  onObservacaoChange: (texto: string) => void;
  onEscolherImagem: (file: File) => void;
  onRemoverImagem: () => void;
  onEnviarSuporte: () => void;
  onCopiar: () => void;
  onMudarValor: () => void;
};
