import type { DocumentoLegalAdminRotulos } from "@rede-enois/design-system/domain";

import type { DocumentoAdminResumo } from "./documento-admin-resumo";

export type AdminDocumentosPageProps = {
  /** null enquanto o servidor ainda não disse se a sessão é administradora. */
  admin: boolean | null;
  labels: DocumentoLegalAdminRotulos;
  tipo: string;
  opcoesTipo: { valor: string; rotulo: string }[];
  onTipo: (tipo: string) => void;
  titulo: string;
  onTitulo: (titulo: string) => void;
  resumo: string;
  onResumo: (resumo: string) => void;
  conteudo: string;
  onConteudo: (conteudo: string) => void;
  rascunho: { estado: "inicial" | "enviando" | "criado" | "falhou"; versao: number | null };
  onEnviar: () => void;
  idRascunho: string | null;
  publicando: boolean;
  onPublicar: () => void;
  confirmando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
  publicados: DocumentoAdminResumo[];
  historicoCarregando: boolean;
  historicoErro: boolean;
};
