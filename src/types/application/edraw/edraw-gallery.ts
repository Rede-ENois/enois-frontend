import type { EdrawHighlight } from "./edraw-highlight";
import type { EdrawRegion } from "./edraw-region";

export type EdrawGallery = {
  highlights: EdrawHighlight[];
  topRegions: EdrawRegion[];
};
