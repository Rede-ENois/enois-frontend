import type { EdrawHistoryEntry } from "./edraw-history-entry";

export type EdrawPixelInfo = {
  x: number;
  y: number;
  colorRgb: number;
  colorHex: string;
  userId: string | null;
  username: string | null;
  origin: string;
  changedAt: string | null;
  painted: boolean;
  history: EdrawHistoryEntry[];
};
