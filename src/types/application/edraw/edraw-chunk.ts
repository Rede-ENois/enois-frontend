import type { EdrawPixel } from "./edraw-pixel";

export type EdrawChunk = {
  cx: number;
  cy: number;
  size: number;
  pixels: EdrawPixel[];
};
