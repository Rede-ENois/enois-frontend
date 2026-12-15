// A prévia do anexo no compositor (#1406). Vive aqui, e não na rota, porque o design system não
// pode ser importado para dentro dele mesmo: este arquivo desenha a prévia e o estado de cada
// anexo, e a rota do feed e a da comunidade só compõem e ligam os eventos.
import { texts } from "@/texts";
import type { ComposerMediaPreviewState } from "@/types/components/feed/composer-media-preview-state";
import { SpoilerPreview } from "@rede-enois/design-system/domain";
import { AlertTriangle, GraduationCap, X } from "lucide-react";

import { cn } from "@/lib/utils";

/** A prévia de um anexo do compositor: a imagem, o spoiler, o estado do envio e o remover. */
export function ComposerMediaPreview(props: {
  item: ComposerMediaPreviewState;
  previewUrl: string | undefined;
  spoilerActive: boolean;
  spoilerLabel: string;
  size: "compact" | "large";
  removeLabel: string;
  onRemove: () => void;
  onOpenConductLesson: () => void;
}) {
  const { item } = props;
  const compact = props.size === "compact";
  const prohibited = item.moderationStatus === "prohibited";

  return (
    <>
      <SpoilerPreview
        active={props.spoilerActive}
        label={props.spoilerLabel}
        className={compact ? "h-full w-full" : undefined}
      >
        {props.previewUrl ? (
          <img
            src={props.previewUrl}
            alt=""
            className={
              compact
                ? `h-full w-full object-cover ${prohibited ? "scale-110 blur-md" : ""}`
                : `h-48 w-full object-cover bg-surface-1 ${prohibited ? "scale-105 blur-lg" : ""}`
            }
          />
        ) : null}
      </SpoilerPreview>

      {prohibited && (
        <div
          className={
            compact
              ? "absolute inset-0 grid place-items-center bg-surface-card/85 p-2 text-center backdrop-blur-md"
              : "absolute inset-0 grid place-items-center bg-surface-card/85 p-3 text-center backdrop-blur-md"
          }
          title={
            compact
              ? `${texts.feed.composer.imageProhibitedTitle}: ${texts.feed.composer.imageProhibitedMessage}`
              : undefined
          }
        >
          {compact ? (
            <div className="flex flex-col items-center">
              <AlertTriangle
                aria-label={texts.feed.composer.imageProhibitedTitle}
                className={cn("h-6 w-6 text-amber-500 animate-pulse dark:text-amber-400")}
              />

              <button
                type="button"
                onClick={props.onOpenConductLesson}
                className="mt-1 text-[10px] font-medium text-amber-700 dark:text-amber-300 underline hover:no-underline"
              >
                <>{texts.conductLesson.openShort}</>
              </button>
            </div>
          ) : (
            <div className="max-w-xs">
              <AlertTriangle
                aria-hidden
                className={cn(
                  "mx-auto mb-1.5 h-7 w-7 text-amber-500 animate-pulse",
                  "dark:text-amber-400",
                )}
              />

              <p className="text-sm font-semibold text-text-strong">
                {texts.feed.composer.imageProhibitedTitle}
              </p>

              <p className="mt-1 text-xs text-text-subtle">
                {texts.feed.composer.imageProhibitedMessage}
              </p>

              <button
                type="button"
                onClick={props.onOpenConductLesson}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                <GraduationCap className="h-3.5 w-3.5" aria-hidden />

                <>{texts.conductLesson.open}</>
              </button>
            </div>
          )}

          {compact && <span className="sr-only">{texts.feed.composer.imageProhibitedMessage}</span>}
        </div>
      )}

      {item.moderationStatus === "checking" && (
        <div className="absolute inset-0 grid place-items-center bg-surface-card/70 backdrop-blur-sm">
          <span
            className={
              compact
                ? "rounded-full bg-surface-card px-2 py-1 text-[10px] text-text-strong"
                : "rounded-full bg-surface-card px-3 py-1 text-xs text-text-strong"
            }
          >
            {texts.feed.composer.imageChecking}
          </span>
        </div>
      )}

      {item.moderationStatus === "blocked" && (
        <div
          className={
            compact
              ? "absolute inset-x-1 bottom-1 rounded bg-destructive/90 px-1 py-0.5 text-[9px] leading-tight text-white"
              : "absolute inset-x-2 bottom-2 rounded-lg bg-destructive/90 px-2 py-1 text-xs text-white"
          }
        >
          {item.moderationError ?? texts.feed.composer.imageCheckError}
        </div>
      )}

      {item.moderationStatus === "error" && (
        <div
          className={
            compact
              ? "absolute inset-x-1 bottom-1 rounded bg-surface-card/90 px-1 py-0.5 text-[9px] leading-tight text-text-strong"
              : "absolute inset-x-2 bottom-2 rounded-lg bg-surface-card/90 px-2 py-1 text-xs text-text-strong"
          }
        >
          {texts.feed.composer.imageUploadNetworkError}
        </div>
      )}

      <button
        type="button"
        onClick={props.onRemove}
        aria-label={props.removeLabel}
        title={props.removeLabel}
        className={
          compact
            ? "absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-surface-card/80 text-text-strong"
            : "absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-surface-card/80 text-text-strong shadow hover:bg-surface-card"
        }
      >
        <X className={compact ? "h-3 w-3" : "h-4 w-4"} />
      </button>
    </>
  );
}
