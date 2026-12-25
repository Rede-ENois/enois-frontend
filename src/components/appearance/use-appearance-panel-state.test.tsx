// @vitest-environment jsdom
import { act } from "react";

import { usePreferencesStore } from "@/stores/preferences.store";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAppearancePanelState } from "./use-appearance-panel-state";

const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
  useQuery: () => ({ data: [] }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/theme/sync-theme-collection", () => ({ syncThemeCollection: vi.fn() }));
vi.mock("@/lib/theme/resolve-theme-collection", () => ({ resolveThemeCollection: () => null }));
vi.mock("@/lib/api", () => ({
  marketplaceApi: { purchases: vi.fn() },
  themesApi: { get: vi.fn() },
}));
vi.mock("@rede-enois/design-system/ui", () => ({ useToast: () => ({ toast: vi.fn() }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const preview = () => usePreferencesStore.getState().previewThemeCollection;

describe("useAppearancePanelState: prévia de tema da galeria na página única", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => usePreferencesStore.getState().setPreviewThemeCollection("tema-anterior"));
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
    navigate.mockReset();
  });

  const render = () => {
    let state: ReturnType<typeof useAppearancePanelState> | undefined;
    const Probe = () => {
      state = useAppearancePanelState();
      return null;
    };
    act(() => root.render(<Probe />));
    return {
      get panel() {
        return state!.panel;
      },
      clearPreview: () => state!.clearPreview(),
      reset: () => state!.reset(),
    };
  };

  it("experimentar pré-visualiza sem gravar e limpar encerra a prévia pendente", () => {
    const view = render();
    act(() => view.panel.onCollectionPreview?.("tema-experimentado"));
    expect(preview()).toBe("tema-experimentado");

    act(() => view.clearPreview());

    expect(preview()).toBeNull();
  });

  it("vender o tema leva para a loja e também encerra a prévia", () => {
    const view = render();
    act(() => view.panel.onCollectionPreview?.("tema-experimentado"));
    expect(preview()).toBe("tema-experimentado");

    act(() => view.panel.onSell?.());

    expect(preview()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ to: "/carteira", search: { tab: "loja" } });
  });
});
