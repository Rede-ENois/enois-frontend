import { useReactionPickerFavorites } from "@/lib/reactions/reaction-picker-favorites";
import { useReactionPickerTrigger } from "@/lib/reactions/reaction-picker-gatilho";
import { useEnoisReactionGlyphs } from "@/lib/reactions/use-enois-reaction-glyphs";

/**
 * O seletor de reações da página inteira, num gancho só.
 *
 * As partes moram nele porque cada uma já teve o próprio `MutationObserver` no documento e a página
 * inteira era varrida várias vezes a cada nó novo — o que travava o navegador ao abrir o seletor. A
 * fileira e a barra de rolagem vão numa passada só (`useReactionPickerFavorites`); o desenho das
 * figurinhas no texto tem o observador dele, que só olha o que mudou.
 */
export function useReactionPicker(): void {
  useEnoisReactionGlyphs();
  useReactionPickerFavorites();
  useReactionPickerTrigger();
}
