// View do diálogo de avaliação de sessão de mentoria (#1411). Vive aqui, e não em
// src/components/mentoring, pelo mesmo motivo das outras views: o design system não pode ser
// importado para dentro dele mesmo — este arquivo desenha a nota e o comentário, e a lista de
// sessões só liga a mutação e o aviso de resultado.
import { type ChangeEvent, useState } from "react";

import { texts } from "@/texts";
import type { SessionRatingDialogProps } from "@/types/components/mentoring/session-rating-dialog-props";
import type { SessionRatingSummaryProps } from "@/types/components/mentoring/session-rating-summary-props";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Textarea,
} from "@rede-enois/design-system/ui";
import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

const SCORES = [1, 2, 3, 4, 5] as const;
const MAX_COMMENT = 1000;

/** Nota em estrelas: cada estrela é um botão de verdade, com rótulo acessível e `aria-pressed`. */
function StarPicker({
  value,
  onChange,
  readOnly = false,
}: {
  value: number;
  onChange?: (score: number) => void;
  readOnly?: boolean;
}) {
  return (
    <div
      className="flex items-center gap-0.5"
      role="group"
      aria-label={texts.mentoring.rateScoreLabel}
    >
      {SCORES.map((star) => (
        <button
          key={star}
          type="button"
          disabled={readOnly}
          aria-label={texts.mentoring.rateStarLabel(star)}
          aria-pressed={value >= star}
          onClick={() => onChange?.(star)}
          className={cn(
            "inline-flex items-center justify-center rounded-full p-0.5",
            readOnly ? "cursor-default" : "cursor-pointer",
          )}
        >
          <Star
            className={cn(
              "h-4 w-4",
              star <= value ? "fill-opportunity text-opportunity" : "text-border",
            )}
          />
        </button>
      ))}
    </div>
  );
}

export function SessionRatingDialog({
  open,
  onOpenChange,
  pending,
  onRate,
}: SessionRatingDialogProps) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-normal">{texts.mentoring.rateSessionTitle}</DialogTitle>

          <DialogDescription className="text-sm text-muted-foreground">
            {texts.mentoring.rateSessionHint}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pt-2">
          <div className="space-y-1">
            <p className="text-sm font-medium text-text-strong">{texts.mentoring.rateScoreLabel}</p>

            <StarPicker value={score} onChange={setScore} />
          </div>

          <div className="space-y-1">
            <label htmlFor="session-rating-comment" className="text-xs text-text-subtle">
              {texts.mentoring.rateCommentLabel}
            </label>

            <Textarea
              id="session-rating-comment"
              value={comment}
              onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setComment(event.target.value)}
              rows={3}
              maxLength={MAX_COMMENT}
              placeholder={texts.mentoring.rateCommentPlaceholder}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            {texts.mentoring.agendaKeep}
          </Button>

          <Button
            className="rounded-full"
            onClick={() => onRate(score, comment)}
            disabled={pending || score < 1}
          >
            {pending ? texts.mentoring.rateSubmitting : texts.mentoring.rateSubmit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Linha da sessão já avaliada: a nota que o mentorado deu fica visível ali, sem botão de novo. */
export function SessionRatingSummary({ score }: SessionRatingSummaryProps) {
  return (
    <p className="inline-flex items-center gap-1 text-xs text-text-subtle">
      <Star className="h-3.5 w-3.5 fill-opportunity text-opportunity" />
      {texts.mentoring.ratedLabel(score)}
    </p>
  );
}

/** Botão da sessão concluída ainda sem nota. */
export function SessionRateButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" className="rounded-full" onClick={onClick}>
      <Star className="mr-1 h-3.5 w-3.5" />
      {texts.mentoring.rateSession}
    </Button>
  );
}
