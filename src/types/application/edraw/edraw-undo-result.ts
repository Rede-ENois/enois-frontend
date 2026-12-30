import type { EdrawEnergy } from "./edraw-energy";
import type { EdrawPixel } from "./edraw-pixel";

/** Resultado de desfazer a última pintura: energia devolvida e estado restaurado dos pixels. */
export type EdrawUndoResult = {
  energy: EdrawEnergy;
  pixels: EdrawPixel[];
};
