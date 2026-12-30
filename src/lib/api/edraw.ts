import type { EdrawBooster } from "@/types/application/edraw/edraw-booster";
import type { EdrawChunk } from "@/types/application/edraw/edraw-chunk";
import type { EdrawEnergy } from "@/types/application/edraw/edraw-energy";
import type { EdrawEvent } from "@/types/application/edraw/edraw-event";
import type { EdrawGallery } from "@/types/application/edraw/edraw-gallery";
import type { EdrawHistoryEntry } from "@/types/application/edraw/edraw-history-entry";
import type { EdrawPaintResult } from "@/types/application/edraw/edraw-paint-result";
import type { EdrawPixelInfo } from "@/types/application/edraw/edraw-pixel-info";
import type { EdrawRankingEntry } from "@/types/application/edraw/edraw-ranking-entry";
import type { EdrawSparkQuote } from "@/types/application/edraw/edraw-spark-quote";
import type { EdrawState } from "@/types/application/edraw/edraw-state";
import type { EdrawSupportTicket } from "@/types/application/edraw/edraw-support-ticket";
import type { EdrawTimelinePoint } from "@/types/application/edraw/edraw-timeline-point";
import type { EdrawUndoResult } from "@/types/application/edraw/edraw-undo-result";
import type { EdrawUserStats } from "@/types/application/edraw/edraw-user-stats";

import { api } from "@/lib/api-client";

/** Cliente do Édraw: canvas por chunks, energia, engajamento e Boosters (Pix/faíscas). */
export const edrawApi = {
  state: () => api.get<EdrawState>("/edraw/state"),
  chunks: (chunks: [number, number][]) =>
    api.get<EdrawChunk[]>(
      `/edraw/chunks?chunks=${encodeURIComponent(chunks.map(([cx, cy]) => `${cx},${cy}`).join(";"))}`,
    ),
  pixel: (x: number, y: number) => api.get<EdrawPixelInfo>(`/edraw/pixels/${x}/${y}`),
  energy: () => api.get<EdrawEnergy>("/edraw/energy"),
  paint: (requestId: string, pixels: { x: number; y: number; colorHex: string }[]) =>
    api.post<EdrawPaintResult>("/edraw/paint", { requestId, pixels }),
  undo: () => api.post<EdrawUndoResult>("/edraw/undo", {}),
  history: (limit = 50) => api.get<EdrawHistoryEntry[]>(`/edraw/history?limit=${limit}`),
  timeline: (days = 30) => api.get<EdrawTimelinePoint[]>(`/edraw/timeline?days=${days}`),
  ranking: (limit = 50) => api.get<EdrawRankingEntry[]>(`/edraw/ranking?limit=${limit}`),
  gallery: () => api.get<EdrawGallery>("/edraw/gallery"),
  events: () => api.get<EdrawEvent[]>("/edraw/events"),
  myStats: () => api.get<EdrawUserStats>("/edraw/me/stats"),
  userStats: (username: string) =>
    api.get<EdrawUserStats>(`/edraw/users/${encodeURIComponent(username)}/stats`),
  boostersMine: () => api.get<EdrawBooster[]>("/edraw/boosters/mine"),
  createBooster: () => api.post<EdrawBooster>("/edraw/boosters"),
  sparkQuote: (pixels: number) =>
    api.get<EdrawSparkQuote>(`/edraw/boosters/quote?pixels=${encodeURIComponent(String(pixels))}`),
  buyWithSparks: (data: { pixels?: number; amountMf?: number; requestId?: string }) =>
    api.post<EdrawBooster>("/edraw/boosters/sparks", data),
  openBoosterSupport: (id: string, data: { proof: string; imageUrl?: string | null }) =>
    api.post<EdrawSupportTicket>(`/edraw/boosters/${encodeURIComponent(id)}/support`, data),
};
