import { useEffect, useRef } from "react";

import { useToast } from "@rede-enois/design-system/ui";

import { tirarAvisos, useReactionPickerFavorites } from "@/lib/reactions/reaction-picker-favorites";
import { useReactionPickerTrigger } from "@/lib/reactions/reaction-picker-gatilho";
import { useEnoisReactionGlyphs } from "@/lib/reactions/use-enois-reaction-glyphs";

/**
 * O seletor de reações da página inteira, num gancho só.
 *
 * As três partes moram nele porque cada uma já teve o próprio `MutationObserver` no documento e a
 * página inteira era varrida três vezes a cada nó novo — o que travava o navegador ao abrir o
 * seletor. A fileira e a barra de rolagem vão numa passada só (`useReactionPickerFavorites`); o
 * desenho das figurinhas no texto tem o observador dele, que só olha o que mudou, e a barra de
 * rolagem é medida uma vez por popover.
 */
export function useReactionPicker(): void {
  useEnoisReactionGlyphs();
  useReactionPickerFavorites();
  useReactionPickerTrigger();
  useAvisosDoSeletor();
}

/**
 * Os avisos do seletor ("Reações favoritas salvas") vão pelo `ToastProvider` do design system. O
 * aviso da fileira era um nó próprio no `body`, apagado por um `setTimeout`: cada um era um nó a
 * mais para a passada ler (e o relógio do teste ficava pendurado).
 *
 * O relógio é um `setTimeout` que se reagenda só enquanto há aviso: um `setInterval` fixo mantém o
 * laço de render do jsdom acordado para sempre e o teste nunca termina.
 */
const ATRASO_ENTRE_AVISOS = 50;

function useAvisosDoSeletor(): void {
  // Fora do `ToastProvider` (um teste), o `toast` do contexto não desenha nada.
  const { toast } = useToast();
  const mostrar = useRef(toast);
  useEffect(() => {
    mostrar.current = toast;
  }, [toast]);
  useEffect(() => {
    if (typeof document === "undefined") return;
    let proximo = 0;
    const reproduzir = () => {
      const avisos = tirarAvisos();
      for (const texto of avisos) mostrar.current(texto);
      proximo = avisos.length > 0 ? window.setTimeout(reproduzir, ATRASO_ENTRE_AVISOS) : 0;
    };
    let relogio: number = window.setTimeout(reproduzir, ATRASO_ENTRE_AVISOS);
    return () => {
      clearTimeout(relogio);
      clearTimeout(proximo);
      relogio = 0;
      proximo = 0;
      tirarAvisos();
    };
  }, []);
}
