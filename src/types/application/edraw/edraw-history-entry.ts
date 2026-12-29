export type EdrawHistoryEntry = {
  id: number;
  x: number;
  y: number;
  colorRgb: number;
  colorHex: string;
  oldColorHex: string | null;
  userId: string | null;
  username: string | null;
  origin: string;
  changedAt: string;
};
