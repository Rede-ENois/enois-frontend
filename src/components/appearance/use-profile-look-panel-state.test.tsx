// @vitest-environment jsdom
import { act } from "react";

import {
  emptyProfileAppearance,
  toProfileAppearance,
} from "@/types/application/profile/profile-appearance";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useProfileLookPanelState } from "./use-profile-look-panel-state";

const mocks = vi.hoisted(() => ({
  setProfileAppearance: vi.fn(),
  setQueryData: vi.fn(),
  invalidateQueries: vi.fn(),
  toast: vi.fn(),
  writeCardTilt: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: mocks.invalidateQueries,
    setQueryData: mocks.setQueryData,
  }),
  useMutation: (options: {
    mutationFn: (input: unknown) => unknown;
    onSuccess?: (saved: unknown) => void;
  }) => ({
    mutate: (input: unknown) => {
      const result = options.mutationFn(input);
      void Promise.resolve(result).then((saved) => options.onSuccess?.(saved));
    },
    isPending: false,
  }),
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/lib/api", () => ({
  profileApi: { setProfileAppearance: mocks.setProfileAppearance },
  cosmeticsApi: { setNameStyle: vi.fn(), setContributorTagColor: vi.fn() },
}));
vi.mock("@/lib/lite-mode", () => ({
  readCardTilt: () => false,
  writeCardTilt: mocks.writeCardTilt,
  subscribeLiteFlags: () => () => {},
}));
vi.mock("@/components/wallet/owned-items", () => ({
  OwnedItems: ({ onGoToStore }: { onGoToStore: () => void }) => (
    <button type="button" onClick={onGoToStore}>
      ir para a loja
    </button>
  ),
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const saved = toProfileAppearance({ social: { theme: "arcade-8bit" } } as never);

describe("useProfileLookPanelState: página única de Aparência e personalização", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    mocks.setProfileAppearance.mockResolvedValue(saved);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
    localStorage.clear();
    mocks.setProfileAppearance.mockReset();
    mocks.setQueryData.mockReset();
    mocks.invalidateQueries.mockReset();
    mocks.toast.mockReset();
    mocks.writeCardTilt.mockReset();
    mocks.navigate.mockReset();
  });

  const render = (onPreview = vi.fn(), value = emptyProfileAppearance()) => {
    let state: ReturnType<typeof useProfileLookPanelState> | undefined;
    const Probe = () => {
      state = useProfileLookPanelState({
        value,
        onPreview,
        profile: {
          name: "Marina Rocha",
          contributor: true,
          messages: { tabIdentity: "Quem eu sou", tabItems: "Meus itens" },
        },
      });
      return (
        <div>
          {state.panel.identitySlot}

          {state.panel.itemsSlot}
        </div>
      );
    };
    act(() => root.render(<Probe />));
    return {
      onPreview,
      get panel() {
        return state!.panel;
      },
    };
  };

  it("salvar grava a vitrine, põe o documento salvo no cache e encerra a prévia", async () => {
    const view = render();
    act(() => view.panel.onDraftChange(saved));
    await act(async () => {
      view.panel.onSave(saved);
      await Promise.resolve();
    });

    expect(mocks.setProfileAppearance).toHaveBeenCalledWith(saved);
    expect(mocks.setQueryData).toHaveBeenCalledWith(["me"], expect.any(Function));
    const update = mocks.setQueryData.mock.calls[0][1] as (previous: unknown) => unknown;
    expect(update({ name: "Marina" })).toEqual({
      name: "Marina",
      profileAppearance: saved,
      profileLook: saved.social,
    });
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["profile"] });
    expect(view.onPreview).toHaveBeenCalledWith(null);
  });

  it("o rascunho segue o valor gravado sem apagar o que a pessoa escolheu", () => {
    const view = render();
    expect(view.panel.value).toEqual(emptyProfileAppearance());
    act(() => view.panel.onDraftChange(saved));
    expect(view.panel.value).toEqual(saved);
  });

  it("sair para a loja pelos Itens encerra a prévia", () => {
    const view = render();
    const button = [...host.ownerDocument.querySelectorAll("button")].find(
      (item) => item.textContent === "ir para a loja",
    );
    // O OwnedItemsTab só aparece autenticado e desenha o OwnedItems; o botão vem dele.
    act(() => button?.click());
    expect(view.onPreview).toHaveBeenCalledWith(null);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/carteira", search: { tab: "loja" } });
  });

  it("identidade: o 3D do cartão mora aqui, começa desligado e grava no aparelho", () => {
    render();
    const switchDo3d = () =>
      [...document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find((button) =>
        button.parentElement?.textContent?.includes("3D"),
      );
    expect(document.body.textContent).toContain("Efeito 3D no cartão de perfil");
    expect(switchDo3d()?.getAttribute("aria-checked")).toBe("false");

    act(() => switchDo3d()!.click());

    expect(switchDo3d()?.getAttribute("aria-checked")).toBe("true");
    expect(mocks.writeCardTilt).toHaveBeenCalledWith(true);
    expect(mocks.setProfileAppearance).not.toHaveBeenCalled();
  });
});
