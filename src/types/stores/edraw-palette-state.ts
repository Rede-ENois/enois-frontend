export type EdrawPaletteState = {
  customColors: string[];
  addColor: (color: string) => void;
  removeColor: (color: string) => void;
};
