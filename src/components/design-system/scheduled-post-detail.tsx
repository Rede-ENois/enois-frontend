// Views do agendado (#1194). Vivem aqui, e não em src/components/feed, porque o design system
// não pode ser importado para dentro dele mesmo: este arquivo desenha a tela e a rota do feed só
// compõe e liga os eventos.
import { texts } from "@/texts";
import type { ScheduledDetailsView } from "@/types/components/feed/scheduled-details-view";
import type { ScheduledPreviewView } from "@/types/components/feed/scheduled-preview-view";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@rede-enois/design-system/ui";
import { AlertTriangle, CalendarClock, CheckCircle, Pencil, X } from "lucide-react";

/** A prévia de quem vai agendar: o horário, o que vai ao ar e a conferência antes do envio. */
export function ScheduledPlanDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  view: ScheduledPreviewView;
  scheduledFor: string;
  errors: number;
  pending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const { view } = props;
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{texts.feed.composer.scheduledPreview}</DialogTitle>

          <DialogDescription>{props.scheduledFor}</DialogDescription>
        </DialogHeader>

        <ScheduledPlanReview
          view={view}
          errors={props.errors}
          pending={props.pending}
          onBack={props.onBack}
          onConfirm={props.onConfirm}
        />
      </DialogContent>
    </Dialog>
  );
}

/**
 * A fila de agendados (#1194): a linha mostra o resumo e o horário, "Detalhes" abre a conferência
 * do que o servidor guardou, o X cancela e o "Trazer para o compositor" devolve o texto.
 *
 * A mesma fila serve o blog (#1195). Sem `onPreview` não há detalhe: a conferência é do
 * composer, e o "Trazer para o compositor" ali devolve o texto ao editor do blog.
 */
export function ScheduledPostList(props: {
  views: ScheduledDetailsView[];
  openId: string | null;
  canceling: boolean;
  onToggle: (id: string) => void;
  onCancel: (id: string) => void;
  onEdit?: (view: ScheduledDetailsView) => void;
  onPreview?: (view: ScheduledDetailsView) => void;
}) {
  const { views } = props;
  return (
    <section className="surface-card p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-text-strong">
        <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />

        {texts.feed.composer.scheduledTitle(views.length)}
      </h2>

      <ul className="mt-2 space-y-2">
        {views.map((view) => {
          const aberto = view.key === props.openId && !!props.onPreview;
          return (
            <li key={view.key} className="rounded-xl bg-surface-1 px-3 py-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-text-strong">{view.summary}</p>

                  <p className="text-xs text-text-subtle">
                    {view.scheduledAt}
                    {view.issues[0]?.text ? ` · ${view.issues[0].text}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {props.onEdit && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="rounded-full"
                      onClick={() => props.onEdit?.(view)}
                    >
                      {texts.feed.composer.scheduledEdit}
                    </Button>
                  )}
                  {props.onPreview && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="rounded-full"
                      aria-expanded={aberto}
                      onClick={() => props.onToggle(view.key)}
                    >
                      {aberto
                        ? texts.feed.composer.scheduledHide
                        : texts.feed.composer.scheduledDetails}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="rounded-full"
                    title={texts.feed.composer.scheduleCancel}
                    aria-label={texts.feed.composer.scheduleCancel}
                    disabled={props.canceling}
                    onClick={() => props.onCancel(view.key)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {aberto && (
                <ScheduledPostDetails
                  view={view}
                  canceling={props.canceling}
                  onPreview={() => props.onPreview?.(view)}
                  onCancel={() => props.onCancel(view.key)}
                  onEdit={() => props.onEdit?.(view)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A prévia de um agendado (ou do que vai sair agora): só o texto como vai ao ar. */
export function ScheduledPreviewDialog(props: { view: ScheduledPreviewView; onClose: () => void }) {
  const { view } = props;
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{texts.feed.composer.scheduledPreview}</DialogTitle>
        </DialogHeader>

        <p className="text-xs text-text-subtle">
          {[view.topic, view.scheduledFor].filter(Boolean).join(" · ")}
        </p>

        {view.preview ? (
          <p className="whitespace-pre-wrap break-words text-sm text-text-strong">{view.preview}</p>
        ) : (
          <p className="text-sm text-text-subtle">{texts.feed.composer.scheduledPage}</p>
        )}

        {view.pageHtml && (
          <p className="text-xs text-text-subtle">
            {view.pageHtmlLabel} caracteres de HTML · {view.pageCssLabel} caracteres de CSS
          </p>
        )}

        {view.pollOptions.length > 0 && (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-text-strong">
            {view.pollOptions.map((opcao) => (
              <li key={opcao}>{opcao}</li>
            ))}
          </ol>
        )}

        <p className="text-xs text-text-subtle">{texts.feed.composer.scheduledPreviewNote}</p>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A conferência do agendado (#1194): o que o servidor guardou, o que impediria a publicação na
 * hora marcada e o caminho para corrigir ("Trazer para o compositor") ou apagar.
 */
export function ScheduledPostDetails(props: {
  view: ScheduledDetailsView;
  onEdit: () => void;
  onPreview: () => void;
  onCancel: () => void;
  canceling: boolean;
}) {
  const { view } = props;
  return (
    <div className="mt-2 rounded-xl border border-border-soft bg-surface-0 p-3 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-subtle">
        <span>{view.topic}</span>

        <span>{view.scheduledAt}</span>

        {view.mediaCount && (
          <span>
            {view.mediaCount} {view.mediaCount === 1 ? "anexo" : "anexos"}
          </span>
        )}

        {view.attempts > 0 && (
          <span>
            {view.attempts} {view.attempts === 1 ? "tentativa" : "tentativas"}
          </span>
        )}
      </div>

      <div className="mt-2" data-testid="scheduled-recheck">
        <p className="font-semibold text-text-strong">{texts.feed.composer.scheduledRecheck}</p>

        {view.issues.length === 0 ? (
          <p className="mt-1 flex items-center gap-1.5 text-text-subtle">
            <CheckCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />

            {texts.feed.composer.scheduledReady}
          </p>
        ) : (
          <ul className="mt-1 space-y-1">
            {view.issues.map((issue) => (
              <li
                key={issue.text}
                className={
                  issue.level === "error"
                    ? "flex items-start gap-1.5 text-destructive"
                    : "flex items-start gap-1.5 text-text-subtle"
                }
              >
                {issue.level === "error" ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}

                {issue.text}
              </li>
            ))}
          </ul>
        )}
      </div>

      {view.pageHtml && (
        <p className="mt-2 text-text-subtle">
          {view.pageHtmlLabel} caracteres de HTML · {view.pageCssLabel} caracteres de CSS
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-full"
          onClick={props.onEdit}
        >
          <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />

          {texts.feed.composer.scheduledEdit}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-full"
          onClick={props.onPreview}
        >
          {texts.feed.composer.scheduledPreview}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="rounded-full text-destructive"
          disabled={props.canceling}
          onClick={props.onCancel}
        >
          {texts.feed.composer.scheduleCancel}
        </Button>
      </div>

      <p className="mt-2 text-text-subtle">{texts.feed.composer.scheduledEditNote}</p>
    </div>
  );
}

/**
 * A prévia de quem vai agendar e a conferência dele: o "Agendar" daqui chega um clique depois de
 * a pessoa ter visto o que sai, e fica bloqueado enquanto houver erro.
 */
export function ScheduledPlanReview(props: {
  view: ScheduledPreviewView;
  errors: number;
  pending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const { view } = props;
  return (
    <div className="space-y-2 text-sm" data-testid="publish-preview">
      <p className="text-xs text-text-subtle">{view.topic}</p>

      {view.preview && (
        <p className="whitespace-pre-wrap break-words rounded-xl bg-surface-1 p-3 text-text-strong">
          {view.preview}
        </p>
      )}

      {view.pageHtml && (
        <>
          <p className="text-xs text-text-subtle">
            {view.pageHtmlLabel} caracteres de HTML · {view.pageCssLabel} caracteres de CSS
          </p>

          <pre className="max-h-64 overflow-auto rounded-xl bg-surface-1 p-3 text-[11px] leading-relaxed">
            {view.pageHtml}
          </pre>
        </>
      )}

      {view.pollOptions.length > 0 && (
        <ol className="list-decimal space-y-1 pl-5 text-text-strong">
          {view.pollOptions.map((opcao) => (
            <li key={opcao}>{opcao}</li>
          ))}
        </ol>
      )}

      {view.issues.length > 0 && (
        <ul className="space-y-1 text-xs" data-testid="publish-issues">
          {view.issues.map((issue) => (
            <li
              key={issue.text}
              className={issue.level === "error" ? "text-destructive" : "text-text-subtle"}
            >
              {issue.level === "error" ? `${texts.feed.composer.scheduledPreviewError} ` : ""}

              {issue.text}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button type="button" variant="outline" className="rounded-full" onClick={props.onBack}>
          {texts.feed.composer.scheduledBack}
        </Button>

        <Button
          type="button"
          className="rounded-full"
          disabled={props.errors > 0 || props.pending}
          onClick={props.onConfirm}
        >
          {texts.feed.composer.scheduleConfirm}
        </Button>
      </div>
    </div>
  );
}
