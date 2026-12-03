import type { ScheduledDetailsView } from "@/types/components/feed/scheduled-details-view";

/** A prévia: o detalhe de quem está na fila, ou o plano que vai sair agora. */
export type ScheduledPreviewView = ScheduledDetailsView & { scheduledFor: string };
