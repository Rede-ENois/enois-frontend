// @vitest-environment jsdom
import { act } from "react";
import type { ReactNode } from "react";

import {
  type ProfileAppearance,
  toProfileAppearance,
} from "@/types/application/profile/profile-appearance";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileLookDialog } from "./profile-look-dialog";

const navigate = vi.fn();
const setNameStyle = vi.fn();
const setContributorTagColor = vi.fn();
const setProfileAppearance = vi.fn().mockResolvedValue({});

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
  useMutation: (options: { mutationFn: unknown }) => ({
    mutate: (input: unknown) => void (options.mutationFn as (value: unknown) => unknown)(input),
    isPending: false,
  }),
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/api", () => ({
  cosmeticsApi: {
    setNameStyle: (...args: unknown[]) => setNameStyle(...args),
    setContributorTagColor: (...args: unknown[]) => setContributorTagColor(...args),
  },
  profileApi: {
    setProfileAppearance: (...args: unknown[]) => setProfileAppearance(...args),
  },
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: vi.fn() }),
}));

/**
 * O diálogo do design system só repassa o conteúdo: aqui os separadores viram botões com o
 * próprio slot, para o teste provar o que foi passado e não a pintura.
 */
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/domain")>()),
  ProfileLookDialog: ({
    identitySlot,
    itemsSlot,
    onSave,
    onOpenChange,
    messages,
  }: {
    identitySlot?: ReactNode;
    itemsSlot?: ReactNode;
    onSave: (next: ProfileAppearance) => void;
    onOpenChange: (open: boolean) => void;
    messages?: { tabIdentity?: string; tabItems?: string };
  }) => (
    <div>
      <button
        type="button"
        onClick={() => onSave(toProfileAppearance({ social: { theme: "arcade-8bit" } } as never))}
      >
        salvar
      </button>

      <button type="button" onClick={() => onOpenChange(false)}>
        fechar
      </button>

      <span>rótulo identidade: {messages?.tabIdentity}</span>
      {identitySlot && <section>{identitySlot}</section>}
      {itemsSlot && <section>{itemsSlot}</section>}
    </div>
  ),
  ProfileIdentitySection: ({ messages }: { messages: { nameStyleTitle: string } }) => (
    <p>identidade: {messages.nameStyleTitle}</p>
  ),
}));
vi.mock("@/components/wallet/owned-items", () => ({
  OwnedItems: ({ onGoToStore }: { onGoToStore: () => void }) => (
    <button type="button" onClick={onGoToStore}>
      ir para a loja
    </button>
  ),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("ProfileLookDialog: identidade e itens na aparência do perfil (#1356)", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
    localStorage.clear();
    navigate.mockReset();
    setNameStyle.mockReset();
    setContributorTagColor.mockReset();
    setProfileAppearance.mockClear();
  });

  const click = (label: string) => {
    const button = [...host.querySelectorAll("button")].find((item) => item.textContent === label);
    if (!button) throw new Error(`botão não encontrado: ${label}`);
    act(() => button.click());
  };

  const render = (onPreview = vi.fn(), onOpenChange = vi.fn()) =>
    act(() =>
      root.render(
        <ProfileLookDialog
          open
          onOpenChange={onOpenChange}
          value={toProfileAppearance(null)}
          onPreview={onPreview}
          profile={{
            name: "Marina Rocha",
            contributor: true,
            messages: { tabIdentity: "Quem eu sou", tabItems: "Meus itens" },
          }}
        />,
      ),
    );

  it("leva identidade e itens para dentro do diálogo, com os rótulos da rota", () => {
    render();

    const text = host.textContent ?? "";
    expect(text).toContain("rótulo identidade: Quem eu sou");
    expect(text).toContain("identidade: Estilo do nome do perfil");
    expect(text).toContain("ir para a loja");
  });

  it("ir para a loja a partir dos itens fecha o diálogo e encerra a prévia", () => {
    const onPreview = vi.fn();
    const onOpenChange = vi.fn();
    render(onPreview, onOpenChange);

    click("ir para a loja");

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onPreview).toHaveBeenCalledWith(null);
    expect(navigate).toHaveBeenCalledWith({ to: "/carteira", search: { tab: "loja" } });
  });

  it("salvar grava a vitrine (identidade já grava na escolha)", () => {
    render();

    click("salvar");

    expect(setProfileAppearance).toHaveBeenCalledWith(
      toProfileAppearance({ social: { theme: "arcade-8bit" } } as never),
    );
    expect(setNameStyle).not.toHaveBeenCalled();
  });

  it("o 3D do cartão mora na identidade, vem desligado e grava neste aparelho na hora", () => {
    render();

    const switchDo3d = () =>
      [...host.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find((button) =>
        button.parentElement?.textContent?.includes("3D"),
      );

    expect(host.textContent).toContain("Efeito 3D no cartão de perfil");
    expect(switchDo3d()?.getAttribute("aria-checked")).toBe("false");

    act(() => switchDo3d()!.click());

    expect(switchDo3d()?.getAttribute("aria-checked")).toBe("true");
    expect(localStorage.getItem("connect-grow-card-tilt")).toBe("1");
    // Escolha do aparelho, não do perfil: não sai como escrita de vitrine no "salvar".
    expect(setProfileAppearance).not.toHaveBeenCalled();
  });

  it("o 3D já ligado neste aparelho aparece ligado ao reabrir", () => {
    localStorage.setItem("connect-grow-card-tilt", "1");
    render();

    const switchDo3d = [...host.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find(
      (button) => button.parentElement?.textContent?.includes("3D"),
    );
    expect(switchDo3d?.getAttribute("aria-checked")).toBe("true");
  });
});
