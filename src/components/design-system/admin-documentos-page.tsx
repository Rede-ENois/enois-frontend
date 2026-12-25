import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { AdminDocumentosPageProps } from "@/types/components/admin/admin-documentos-page-props";
import {
  DocumentoLegalAdmin,
  DocumentoLegalPublicarConfirmacao,
} from "@rede-enois/design-system/domain";
import {
  Button,
  EmptyState,
  LoadingState,
  PageBackLink,
  PageHeader,
} from "@rede-enois/design-system/ui";
import { ArrowLeft, FileText, ShieldAlert } from "lucide-react";

/**
 * A página de publicação dos documentos legais, acima do formulário do design system.
 *
 * O cabeçalho é o mesmo `PageHeader` das outras telas (antes a página abria direto no formulário,
 * sem título nem caminho de volta), e a permissão é decidida pelo servidor: enquanto "sou admin?"
 * não responde, mostra o carregamento; quem não é admin vê o aviso e o caminho do painel de
 * moderação em vez de um formulário que a API recusaria.
 *
 * Mora aqui (e não na rota) porque desenha markup e a regra `no-front-markup` proíbe isso na rota.
 */
export function AdminDocumentosPage({
  admin,
  labels,
  tipo,
  opcoesTipo,
  onTipo,
  titulo,
  onTitulo,
  resumo,
  onResumo,
  conteudo,
  onConteudo,
  rascunho,
  onEnviar,
  idRascunho,
  publicando,
  onPublicar,
  confirmando,
  onConfirmar,
  onCancelar,
  publicados,
  historicoCarregando,
  historicoErro,
}: AdminDocumentosPageProps) {
  const t = texts.documentos.admin;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <PageBackLink href="/moderador" icon={ArrowLeft}>
        {t.back}
      </PageBackLink>

      <PageHeader icon={FileText} title={t.title} description={t.description} />

      {admin === null ? (
        <LoadingState />
      ) : !admin ? (
        <div className="rounded-2xl border border-border-soft bg-surface-card">
          <EmptyState icon={ShieldAlert} title={t.accessDenied} description={t.accessDeniedHint}>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/moderador">{t.accessDeniedLink}</Link>
            </Button>
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-3">
          <DocumentoLegalAdmin
            labels={labels}
            tipo={tipo}
            opcoesTipo={opcoesTipo}
            onTipo={onTipo}
            titulo={titulo}
            onTitulo={onTitulo}
            resumo={resumo}
            onResumo={onResumo}
            conteudo={conteudo}
            onConteudo={onConteudo}
            rascunho={rascunho}
            onEnviar={onEnviar}
            idRascunho={idRascunho}
            publicando={publicando}
            onPublicar={onPublicar}
            publicados={publicados}
          >
            <DocumentoLegalPublicarConfirmacao
              labels={labels}
              aberta={confirmando}
              publicando={publicando}
              onConfirmar={onConfirmar}
              onCancelar={onCancelar}
            />
          </DocumentoLegalAdmin>

          {historicoCarregando && <p className="text-sm text-text-subtle">{t.historicoLoading}</p>}

          {historicoErro && (
            <p className="text-sm text-text-subtle" role="alert">
              {t.historicoErro}
            </p>
          )}

          {!historicoCarregando && !historicoErro && publicados.length === 0 && (
            <p className="text-sm text-text-subtle">{t.vazio}</p>
          )}
        </div>
      )}
    </div>
  );
}
