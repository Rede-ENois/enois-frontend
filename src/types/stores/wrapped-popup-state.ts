/** Um ano do popup do Énóis Wrapped que a pessoa já fechou neste navegador. */
export interface WrappedPopupState {
  fechados: number[];
  fechar: (ano: number) => void;
}
