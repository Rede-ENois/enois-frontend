import { useEffect } from "react";

/** O gatilho do seletor do design system: é ele que abre e fecha o popover. */
const GATILHO = 'button[aria-haspopup="dialog"][data-state]';

/**
 * Com o mouse, o clique no gatilho não mexe mais no popover.
 *
 * O `PopoverTrigger` do Radix inverte o `open` a cada clique, e o hover do design system já abriu a
 * lista antes: o clique fechava o que o mouse acabou de abrir — às vezes ela nem chegava a aparecer.
 * Fechada, a lista abre pelo clique de sempre (o `PopoverTrigger`); aberta, o clique do mouse é
 * engolido: fechar é o `Escape`, o clique fora e a saída do hover.
 *
 * O clique engolido não pode ser o primeiro: engolir o `click` do `PopoverTrigger` com a lista
 * fechada deixaria ela fechada para sempre. Pelo toque não há hover: o clique segue abrindo e
 * fechando.
 */
export function instalarGatilho(): () => void {
  const noClique = (evento: MouseEvent) => {
    const alvo = evento.target instanceof Element ? evento.target : null;
    const gatilho = alvo?.closest<HTMLElement>(GATILHO);
    if (!gatilho) return;
    // O clique de toque (`detail` > 0) num aparelho sem hover é o caminho do popover.
    if (evento.detail > 0 && !temHover()) return;
    if (gatilho.getAttribute("data-state") !== "open") return;
    evento.preventDefault();
    evento.stopImmediatePropagation();
  };
  document.addEventListener("click", noClique, true);
  return () => {
    document.removeEventListener("click", noClique, true);
  };
}

/** Um teste sem `matchMedia` (o jsdom puro) é tratado como um navegador de mouse. */
function temHover(): boolean {
  if (typeof matchMedia !== "function") return true;
  return matchMedia("(hover: hover)").matches;
}

export function useReactionPickerTrigger(): void {
  useEffect(() => (typeof document === "undefined" ? undefined : instalarGatilho()), []);
}
