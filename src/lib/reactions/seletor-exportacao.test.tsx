// @vitest-environment jsdom
import { act, useState } from "react";

import { PURPLE_HEART_EMOJI, REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import {
  REACOES_FAVORITAS_STORAGE_KEY,
  useReacoesFavoritasStore,
} from "@/stores/reacoes-favoritas.store";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { ReactionPicker } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { useReactionPickerFavorites } from "./reaction-picker-favorites";
import { useEnoisReactionGlyphs } from "./use-enois-reaction-glyphs";

// O popover do design system se posiciona com radix, que pede um ResizeObserver no jsdom.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// O `ReactionPicker` passa `open`, mas o `Popover` do design system não repassa a prop ao Radix:
// no site quem abre é o gatilho; no teste, o Radix é aberto direto.
const {
  Root: PopoverRoot,
  Trigger: PopoverTrigger,
  Content: PopoverContent,
} = PopoverPrimitive as unknown as {
  Root: typeof PopoverPrimitive.Root;
  Trigger: typeof PopoverPrimitive.Trigger;
  Content: typeof PopoverPrimitive.Content;
};

/** A grade como o `ReactionPicker` a desenha: a fileira e o "+". */
function Grade() {
  const [aberta, setAberta] = useState(false);
  const entradas = Object.entries(REACTION_PICKER_EMOJIS);
  const visiveis = aberta ? entradas : entradas.slice(0, 6);
  return (
    <div className="grid grid-cols-6 gap-1">
      {visiveis.map(([tipo, figura]) => (
        <button key={tipo} type="button" data-reaction-emoji={tipo} title={tipo.toLowerCase()}>
          {figura}
        </button>
      ))}
      {!aberta && (
        <button type="button" title="+" onClick={() => setAberta(true)}>
          +
        </button>
      )}
    </div>
  );
}

/** O gancho da página (`useReactionPicker`) sem o gatilho do hover: o teste só quer a passada. */
function SeletorDaPagina({ abrir }: { abrir: boolean }) {
  useEnoisReactionGlyphs();
  useReactionPickerFavorites();
  return (
    <PopoverRoot open={abrir} onOpenChange={() => undefined} modal={false}>
      <PopoverTrigger asChild>
        <button type="button">Reagir</button>
      </PopoverTrigger>

      <PopoverContent>
        <Grade />
      </PopoverContent>
    </PopoverRoot>
  );
}

let root: Root | null = null;
let host: HTMLElement;

const casas = () => [...document.querySelectorAll<HTMLElement>("[data-reaction-emoji]")];
const popover = () =>
  document.querySelector<HTMLElement>("[data-radix-popper-content-wrapper] > div");

const esperar = (ms = 350) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));

async function abrir() {
  await act(() => {
    root?.render(<SeletorDaPagina abrir />);
  });
  await esperar();
}

/** O texto que a casa deve mostrar: o do seletor, com o coração roxo fora do caminho do arquivo. */
const textoDaCasa = (tipo: string) =>
  tipo === "HEART_PURPLE" ? PURPLE_HEART_EMOJI : (REACTION_PICKER_EMOJIS[tipo] ?? "").trim();

describe("seletor do design system, com a passada da página", () => {
  beforeAll(() => {
    globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
  });

  beforeEach(() => {
    // As casas ficam na lista, vazias: um `setState` de "menos casas" tiraria as ações do store.
    const grades = useReacoesFavoritasStore.getState().grades;
    useReacoesFavoritasStore.setState({
      grades: Object.fromEntries(Object.keys(grades).map((casa) => [casa, { ultimas: [] }])),
    });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = null;
    window.localStorage.removeItem(REACOES_FAVORITAS_STORAGE_KEY);
    document.body.innerHTML = "";
  });

  it("no primeiro abrir, as casas ficam com o texto do seletor (o CSS pinta) e sem a marca do leitor", async () => {
    await abrir();

    const compactas = casas();
    expect(compactas.length).toBeGreaterThan(0);
    for (const casa of compactas) {
      const tipo = casa.getAttribute("data-reaction-emoji") ?? "";
      expect(casa.textContent?.trim(), tipo).toBe(textoDaCasa(tipo));
      // O leitor de glifos não põe a marca na casa: o CSS da casa já pinta a figura dela.
      expect(casa.hasAttribute("data-enois-reaction-glyph"), tipo).toBe(false);
    }
    expect(document.querySelector('button[title="+"]')).not.toBeNull();
  });

  it('no primeiro "+", a lista inteira aparece como o design system desenhou, sem a fileira', async () => {
    await abrir();
    const antes = casas().length;
    await act(() => {
      document.querySelector<HTMLButtonElement>('button[title="+"]')?.click();
    });
    await esperar();

    const depois = casas();
    expect(depois.length).toBeGreaterThan(antes);
    // O "+" abre a lista inteira do design system: nada de fileira nem de barra por cima.
    expect(document.querySelector("[data-reaction-favoritas]")).toBeNull();
    expect(popover()?.hasAttribute("data-reaction-favoritas-fileira")).toBe(false);
    expect(popover()?.querySelector("[data-reaction-na-fileira]")).toBeNull();
    // A casa do seletor é do design system: o leitor de glifos não põe a marca nem troca o texto
    // dela (é a regra que deixava a grade sem figura no primeiro clique, #1226).
    const grade = popover()?.querySelector(":scope > div.grid.grid-cols-6");
    for (const casa of grade?.querySelectorAll<HTMLElement>("[data-reaction-emoji]") ?? []) {
      const tipo = casa.getAttribute("data-reaction-emoji") ?? "";
      expect(casa.textContent?.trim(), tipo).toBe(textoDaCasa(tipo));
      expect(casa.hasAttribute("data-enois-reaction-glyph"), tipo).toBe(false);
    }
  });

  it("com uso guardado, o compacto põe as últimas na frente sem tocar no texto das casas", async () => {
    // O histórico do compacto (a casa da grade, o primeiro desenho do design system).
    const casa = Object.keys(REACTION_PICKER_EMOJIS)[0];
    useReacoesFavoritasStore.setState({ grades: { [casa]: { ultimas: ["LAUGH", "LIKE"] } } });
    await abrir();

    expect(popover()?.getAttribute("data-reaction-favoritas-fileira")).toBe("sim");
    const risos = document.querySelector<HTMLElement>('[data-reaction-emoji="LAUGH"]');
    // A casa não é deslocada no DOM: quem desenha a fileira é o `order` (o CSS).
    expect(risos?.style.getPropertyValue("order")).toBe("0");
    for (const casa of casas()) {
      const tipo = casa.getAttribute("data-reaction-emoji") ?? "";
      expect(casa.textContent?.trim(), tipo).toBe(textoDaCasa(tipo));
    }
  });
});
