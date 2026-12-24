export type SessionRatingDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  onRate: (score: number, comment: string) => void;
};
