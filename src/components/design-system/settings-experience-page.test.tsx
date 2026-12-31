// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { TOPICS, TOPIC_LABELS } from "@/constants/community-topics";
import { translate } from "@/i18n/locale";
import { texts } from "@/texts";
import type { Personalization } from "@/types/application/preferences/personalization";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setPersonalization: vi.fn(),
  toast: vi.fn(),
  personalization: {} as {
    data?: Personalization;
    isPending: boolean;
    isError: boolean;
    refetch: ReturnType<typeof vi.fn>;
  },
}));

const BASE_PERSONALIZATION: Personalization = {
  likedTopics: ["TECNOLOGIA"],
  blockedTopics: ["POLITICA"],
  disabledModules: ["BLOGS"],
  nightRestReminder: true,
  nightRestDismissedOn: null,
  liteMode: false,
  batataMode: false,
  whatsNewEnabled: false,
  whatsNewLastSeen: null,
  preferredLocale: null,
  autoTranslatePosts: false,
};

const copy = texts.settings.experience.topics;
const ALL_TOPICS = TOPICS.filter((topic) => topic !== "Todas");

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    className,
  }: {
    to: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: "/configuracoes/experiencia" } }),
}));

vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => mocks.personalization,
}));

vi.mock("@/lib/api", () => ({
  preferencesApi: { setPersonalization: mocks.setPersonalization },
}));

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { SettingsExperiencePage } = await import("./settings-experience-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("Experiência", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.setPersonalization.mockReset().mockResolvedValue(BASE_PERSONALIZATION);
    mocks.toast.mockReset();
    mocks.personalization = {
      data: { ...BASE_PERSONALIZATION },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    };
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  async function render() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <SettingsExperiencePage />
        </QueryClientProvider>,
      ),
    );
    await flush();
  }

  const button = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent?.trim() === label,
    );

  const group = (label: string): HTMLElement =>
    document.querySelector<HTMLElement>(`[role="group"][aria-label="${label}"]`)!;

  const switchFor = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find((element) =>
      element.parentElement?.textContent?.includes(label),
    );

  const removeButtons = (section: string): HTMLButtonElement[] => [
    ...group(section).querySelectorAll<HTMLButtonElement>('button[aria-label^="Remover "]'),
  ];

  const chipLabels = (section: string): string[] =>
    removeButtons(section).map((element) => element.getAttribute("aria-label")!);

  const trigger = (section: string): HTMLButtonElement =>
    group(section).querySelector<HTMLButtonElement>(
      `button[aria-label="${copy.addFor(section)}"]`,
    )!;

  const dialogFor = (section: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(
      `[role="dialog"][aria-label="${copy.optionsLabel(section)}"]`,
    );

  async function openDropdown(section: string): Promise<HTMLElement> {
    await act(async () => trigger(section).click());
    await flush();
    return dialogFor(section)!;
  }

  const options = (dialog: HTMLElement): HTMLButtonElement[] => [
    ...dialog.querySelectorAll<HTMLButtonElement>("button[data-topic-option]"),
  ];

  const option = (dialog: HTMLElement, label: string): HTMLButtonElement =>
    options(dialog).find((element) => element.textContent?.trim() === label)!;

  async function searchIn(dialog: HTMLElement, value: string) {
    const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  async function pressKey(key: string, target: Element = document.activeElement ?? document.body) {
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    });
    await flush();
  }

  it("mostra os três grupos com explicações distintas", async () => {
    await render();

    expect(host.textContent).toContain(texts.settings.experience.title);
    expect(host.textContent).toContain("O que quero ver");
    expect(host.textContent).toContain("Assuntos que não gosto");
    expect(host.textContent).toContain("O que não quero ver");
    // Cada grupo tem a própria explicação (recomendação x visibilidade de áreas).
    expect(host.textContent).toContain("prioridade nas recomendações");
    expect(host.textContent).toContain("evitar nos seus feeds personalizados");
    expect(host.textContent).toContain("Nada é apagado");
    expect(host.textContent).toContain(texts.settings.experience.summary(1, 1, 1));
  });

  it("mostra só os assuntos selecionados, como chips removíveis", async () => {
    await render();

    expect(chipLabels("O que quero ver")).toEqual([copy.remove("Tecnologia", "O que quero ver")]);
    expect(chipLabels("Assuntos que não gosto")).toEqual([
      copy.remove("Política", "Assuntos que não gosto"),
    ]);
    // Os demais assuntos não ocupam a tela: só aparecem no dropdown.
    expect(host.textContent).not.toContain("Engenharia");
    expect(host.textContent).not.toContain("Cibersegurança");
    // Com chip selecionado o gatilho é só o "+".
    expect(trigger("O que quero ver").textContent?.trim()).toBe("");
    expect(trigger("Assuntos que não gosto").textContent?.trim()).toBe("");
  });

  it("sem assuntos selecionados mostra só o botão de adicionar", async () => {
    mocks.personalization = {
      data: { ...BASE_PERSONALIZATION, likedTopics: [], blockedTopics: [] },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    };
    await render();

    expect(removeButtons("O que quero ver")).toHaveLength(0);
    expect(removeButtons("Assuntos que não gosto")).toHaveLength(0);
    expect(trigger("O que quero ver").textContent?.trim()).toBe(copy.add);
    expect(trigger("Assuntos que não gosto").textContent?.trim()).toBe(copy.add);
    expect(host.textContent).not.toContain("Tecnologia");
    expect(host.textContent).not.toContain("Política");
  });

  it("abre o dropdown com todos os assuntos, busca e fecha no ESC e no clique fora", async () => {
    await render();
    const dialog = await openDropdown("O que quero ver");

    expect(options(dialog)).toHaveLength(ALL_TOPICS.length);
    expect(dialog.querySelector<HTMLInputElement>('input[type="search"]')).not.toBeNull();
    expect(option(dialog, "Tecnologia").getAttribute("aria-pressed")).toBe("true");
    expect(option(dialog, "Engenharia").getAttribute("aria-pressed")).toBe("false");

    await pressKey("Escape");
    expect(dialogFor("O que quero ver")).toBeNull();

    await openDropdown("O que quero ver");
    expect(dialogFor("O que quero ver")).not.toBeNull();
    await act(async () => {
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });
    await flush();
    expect(dialogFor("O que quero ver")).toBeNull();
  });

  it("seleciona vários assuntos pelo dropdown e desmarca direto nele", async () => {
    await render();
    const dialog = await openDropdown("O que quero ver");

    await act(async () => option(dialog, "Engenharia").click());
    await act(async () => option(dialog, "Cibersegurança").click());

    // Continua aberto para seleção múltipla e reflete o estado nos dois lados.
    expect(dialogFor("O que quero ver")).not.toBeNull();
    expect(option(dialog, "Engenharia").getAttribute("aria-pressed")).toBe("true");
    expect(option(dialog, "Cibersegurança").getAttribute("aria-pressed")).toBe("true");
    expect(chipLabels("O que quero ver")).toEqual([
      copy.remove("Tecnologia", "O que quero ver"),
      copy.remove("Engenharia", "O que quero ver"),
      copy.remove("Cibersegurança", "O que quero ver"),
    ]);

    // Desmarcar pelo próprio dropdown.
    await act(async () => option(dialog, "Tecnologia").click());
    expect(option(dialog, "Tecnologia").getAttribute("aria-pressed")).toBe("false");
    expect(chipLabels("O que quero ver")).toEqual([
      copy.remove("Engenharia", "O que quero ver"),
      copy.remove("Cibersegurança", "O que quero ver"),
    ]);

    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();
    expect(mocks.setPersonalization).toHaveBeenCalledWith({
      likedTopics: ["ENGENHARIA", "CIBERSEGURANCA"],
      blockedTopics: ["POLITICA"],
      disabledModules: ["BLOGS"],
      whatsNewEnabled: false,
      preferredLocale: "",
      autoTranslatePosts: false,
    });
  });

  it("remove um chip individualmente sem tocar nos outros assuntos", async () => {
    await render();
    await act(async () => removeButtons("O que quero ver")[0]!.click());

    expect(removeButtons("O que quero ver")).toHaveLength(0);
    expect(trigger("O que quero ver").textContent?.trim()).toBe(copy.add);
    expect(chipLabels("Assuntos que não gosto")).toEqual([
      copy.remove("Política", "Assuntos que não gosto"),
    ]);

    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();
    expect(mocks.setPersonalization).toHaveBeenCalledWith({
      likedTopics: [],
      blockedTopics: ["POLITICA"],
      disabledModules: ["BLOGS"],
      whatsNewEnabled: false,
      preferredLocale: "",
      autoTranslatePosts: false,
    });
  });

  it("busca dentro do dropdown sem diferenciar acentos nem maiúsculas", async () => {
    await render();
    const dialog = await openDropdown("Assuntos que não gosto");

    await searchIn(dialog, "ciber");
    expect(options(dialog).map((element) => element.textContent?.trim())).toEqual([
      TOPIC_LABELS.CIBERSEGURANCA,
    ]);

    await searchIn(dialog, "SAUDE");
    expect(options(dialog).map((element) => element.textContent?.trim())).toEqual([
      TOPIC_LABELS.SAUDE,
    ]);

    await searchIn(dialog, "nao existe");
    expect(options(dialog)).toHaveLength(0);
    expect(dialog.textContent).toContain(copy.noResults);
  });

  it("mantém as duas seções independentes e respeita a exclusividade entre elas", async () => {
    await render();

    // Escolher em "não gosto" não mexe em "quero ver".
    let blockedDialog = await openDropdown("Assuntos que não gosto");
    await act(async () => option(blockedDialog, "Design").click());
    expect(chipLabels("Assuntos que não gosto")).toEqual([
      copy.remove("Política", "Assuntos que não gosto"),
      copy.remove("Design", "Assuntos que não gosto"),
    ]);
    expect(chipLabels("O que quero ver")).toEqual([copy.remove("Tecnologia", "O que quero ver")]);

    await pressKey("Escape");

    // Marcar em "quero ver" um assunto que está no outro lado move para cá (regra atual).
    const likedDialog = await openDropdown("O que quero ver");
    await act(async () => option(likedDialog, "Política").click());
    expect(chipLabels("O que quero ver")).toEqual([
      copy.remove("Tecnologia", "O que quero ver"),
      copy.remove("Política", "O que quero ver"),
    ]);
    expect(chipLabels("Assuntos que não gosto")).toEqual([
      copy.remove("Design", "Assuntos que não gosto"),
    ]);

    // O dropdown do outro lado passa a refletir a seleção atual.
    blockedDialog =
      dialogFor("Assuntos que não gosto") ?? (await openDropdown("Assuntos que não gosto"));
    expect(blockedDialog).not.toBeNull();
    await pressKey("Escape");
    const reopened = await openDropdown("Assuntos que não gosto");
    expect(option(reopened, "Política").getAttribute("aria-pressed")).toBe("false");
    expect(option(reopened, "Design").getAttribute("aria-pressed")).toBe("true");

    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();
    expect(mocks.setPersonalization).toHaveBeenCalledWith({
      likedTopics: ["TECNOLOGIA", "POLITICA"],
      blockedTopics: ["DESIGN"],
      disabledModules: ["BLOGS"],
      whatsNewEnabled: false,
      preferredLocale: "",
      autoTranslatePosts: false,
    });
  });

  it("ao reabrir o dropdown mostra as seleções atuais e os dados salvos voltam em chips", async () => {
    await render();
    let dialog = await openDropdown("O que quero ver");
    await act(async () => option(dialog, "Engenharia").click());
    await pressKey("Escape");

    dialog = await openDropdown("O que quero ver");
    expect(option(dialog, "Tecnologia").getAttribute("aria-pressed")).toBe("true");
    expect(option(dialog, "Engenharia").getAttribute("aria-pressed")).toBe("true");
    expect(option(dialog, "Design").getAttribute("aria-pressed")).toBe("false");
    await pressKey("Escape");

    // Recarregar com o documento salvo do servidor traz os mesmos chips.
    await act(async () => root.unmount());
    root = createRoot(host);
    mocks.personalization = {
      data: {
        ...BASE_PERSONALIZATION,
        likedTopics: ["TECNOLOGIA", "ENGENHARIA"],
        blockedTopics: ["POLITICA", "DESIGN"],
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    };
    await render();
    expect(chipLabels("O que quero ver")).toEqual([
      copy.remove("Tecnologia", "O que quero ver"),
      copy.remove("Engenharia", "O que quero ver"),
    ]);
    expect(chipLabels("Assuntos que não gosto")).toEqual([
      copy.remove("Política", "Assuntos que não gosto"),
      copy.remove("Design", "Assuntos que não gosto"),
    ]);
  });

  it("navega pelas opções com o teclado e fecha com ESC", async () => {
    await render();
    const dialog = await openDropdown("O que quero ver");
    const first = options(dialog)[0]!;
    const second = options(dialog)[1]!;
    await act(async () => first.focus());

    await pressKey("ArrowRight", first);
    expect(document.activeElement).toBe(second);

    await pressKey("End", second);
    expect(document.activeElement).toBe(options(dialog).at(-1));

    await pressKey("Home", document.activeElement!);
    expect(document.activeElement).toBe(first);

    await pressKey("ArrowLeft", first);
    expect(document.activeElement).toBe(options(dialog).at(-1));

    await pressKey("Escape", document.activeElement!);
    expect(dialogFor("O que quero ver")).toBeNull();
  });

  it("desliga uma área sem misturar com recomendação", async () => {
    await render();
    // Blogs começa desativado (switch desligado); religar tira o módulo da lista.
    const blogs = switchFor("Blogs")!;
    expect(blogs.getAttribute("aria-checked")).toBe("false");
    await act(async () => blogs.click());
    await act(async () => switchFor("Grupos")!.click());
    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith(
      expect.objectContaining({ disabledModules: ["GROUPS"] }),
    );
  });

  it("deixa o changelog automático desligado por padrão e permite ativar nas configurações", async () => {
    await render();

    const toggle = switchFor(texts.settings.experience.whatsNewToggle)!;
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    await act(async () => toggle.click());
    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith(
      expect.objectContaining({ whatsNewEnabled: true }),
    );
  });

  it("salva o idioma da interface e a tradução automática de postagens", async () => {
    await render();

    const select = host.querySelector<HTMLSelectElement>("select")!;
    expect(select.value).toBe("");
    await act(async () => {
      select.value = "en";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const autoTitle = translate("pt-BR", "settings.experience.autoTranslateTitle");
    const autoToggle = switchFor(autoTitle)!;
    expect(autoToggle.getAttribute("aria-checked")).toBe("false");
    await act(async () => autoToggle.click());
    expect(autoToggle.getAttribute("aria-checked")).toBe("true");

    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();

    expect(mocks.setPersonalization).toHaveBeenCalledWith(
      expect.objectContaining({ preferredLocale: "en", autoTranslatePosts: true }),
    );
    expect(mocks.toast).toHaveBeenCalledWith(
      translate("pt-BR", "settings.experience.saved"),
      "success",
    );
  });

  it("carrega o idioma e a tradução automática já salvos na conta", async () => {
    mocks.personalization = {
      data: {
        ...BASE_PERSONALIZATION,
        preferredLocale: "es",
        autoTranslatePosts: true,
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    };
    await render();

    expect(host.querySelector<HTMLSelectElement>("select")!.value).toBe("es");
    expect(
      switchFor(translate("pt-BR", "settings.experience.autoTranslateTitle"))!.getAttribute(
        "aria-checked",
      ),
    ).toBe("true");
  });

  it("avisa quando o salvamento falha", async () => {
    mocks.setPersonalization.mockRejectedValue(new Error("sem rede"));
    await render();
    await act(async () => button(texts.settings.experience.save)!.click());
    await flush();
    expect(mocks.toast).toHaveBeenCalledWith("sem rede", "error");
  });

  it("mostra carregando e erro com nova tentativa", async () => {
    mocks.personalization = {
      data: undefined,
      isPending: true,
      isError: false,
      refetch: vi.fn(),
    };
    await render();
    expect(host.querySelector('[role="status"]')).not.toBeNull();
    expect(button(texts.settings.experience.save)).toBeUndefined();

    await act(async () => root.unmount());
    root = createRoot(host);
    const refetch = vi.fn();
    mocks.personalization = { data: undefined, isPending: false, isError: true, refetch };
    await render();
    expect(host.textContent).toContain(texts.settings.experience.loadError);
    await act(async () => button(texts.settings.experience.retry)!.click());
    expect(refetch).toHaveBeenCalled();
  });
});
