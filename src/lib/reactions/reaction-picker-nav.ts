import { useReactionPickerFavorites } from "@/lib/reactions/reaction-picker-favorites";

const NAV_ATTR = "data-reaction-nav-bar";

/** A casa de uma favorita no painel do "+": o CSS a destaca e a tira de dentro da coluna dela. */
function createNavButton(direction: "prev" | "next", label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("data-reaction-nav", direction);
  button.setAttribute("aria-label", label);
  button.title = label;
  button.textContent = direction === "prev" ? "‹" : "›";
  return button;
}

function updateNavButtons(grid: HTMLElement, prev: HTMLButtonElement, next: HTMLButtonElement) {
  const maxScroll = Math.max(0, grid.scrollWidth - grid.clientWidth);
  prev.disabled = grid.scrollLeft <= 2;
  next.disabled = maxScroll <= 2 || grid.scrollLeft >= maxScroll - 2;
}

/**
 * A barra de rolagem do painel do "+".
 *
 * O `mudancas` são as do `MutationObserver` da passada: só o que o React mexeu pode tirar a barra
 * do lugar.
 */
export function attachReactionPickerNav(
  root: ParentNode = document,
  mudancas: readonly MutationRecord[] = [],
): void {
  const popovers = root.querySelectorAll<HTMLElement>("[data-radix-popper-content-wrapper] > div");
  for (const popover of popovers) {
    // A grade do seletor é filha direta do painel.
    const grid = popover.querySelector<HTMLElement>(":scope > div.grid.grid-cols-6");
    if (!grid) continue;
    const isExpanded =
      grid.querySelector("[data-reaction-emoji]") !== null &&
      grid.querySelector('button[title="+"]') === null;
    const barra = popover.querySelector<HTMLElement>(`:scope > [${NAV_ATTR}]`);
    // O painel que o React (re)desenhou: tudo o mais é ajuste da própria passada. Quem chama sem
    // mudanças está pondo a barra de propósito.
    const redesenhado =
      mudancas.length === 0 ||
      mudancas.some((mudanca) =>
        [...mudanca.addedNodes, ...mudanca.removedNodes].some(
          (no) =>
            no instanceof Element &&
            no.closest("[data-radix-popper-content-wrapper]") === popover.parentElement,
        ),
      );
    // O compacto (e o compacto que vira painel pelo "+") não tem lista que role: fica sem a barra.
    if (!isExpanded) {
      barra?.remove();
      continue;
    }
    if (barra) {
      // A passada roda a cada nó novo: só as setas se ajeitam, sem medir a lista de novo.
      const prev = barra.querySelector<HTMLButtonElement>('button[data-reaction-nav="prev"]');
      const next = barra.querySelector<HTMLButtonElement>('button[data-reaction-nav="next"]');
      if (prev && next && redesenhado) updateNavButtons(grid, prev, next);
      continue;
    }
    if (!redesenhado) continue;

    const bar = document.createElement("div");
    bar.setAttribute(NAV_ATTR, "true");

    const hint = document.createElement("span");
    hint.setAttribute("data-reaction-nav-hint", "true");
    hint.setAttribute("aria-hidden", "true");
    hint.textContent = "Mais reações";

    const actions = document.createElement("div");
    actions.setAttribute("data-reaction-nav-actions", "true");

    const prev = createNavButton("prev", "Reações anteriores");
    const next = createNavButton("next", "Próximas reações");

    const step = () => Math.max(180, Math.floor(grid.clientWidth * 0.85));
    prev.addEventListener("click", () => {
      grid.scrollBy({ left: -step(), behavior: "smooth" });
    });
    next.addEventListener("click", () => {
      grid.scrollBy({ left: step(), behavior: "smooth" });
    });
    grid.addEventListener("scroll", () => updateNavButtons(grid, prev, next), { passive: true });

    actions.append(prev, next);
    bar.append(hint, actions);
    popover.append(bar);
    updateNavButtons(grid, prev, next);
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => updateNavButtons(grid, prev, next));
    }
  }
}

/**
 * A barra entra na passada do seletor (`useReactionPickerFavorites`): um `MutationObserver` por
 * parte do seletor era o que travava a página. Fica para quem monta o seletor sem a fileira.
 */
export function useReactionPickerNav(): void {
  useReactionPickerFavorites();
}
