// @vitest-environment jsdom
import { type ReactNode, act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { Route } from "@/routes/roleplay.$slug";
import type { Campaign } from "@/types/application/roleplay/campaign";
import type { RoleplayCampaignPageProps } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), toast: vi.fn(), excluir: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: () => ReactNode }) => ({
    options,
    useParams: () => ({ slug: "campanha-teste-997" }),
    useLoaderData: () => undefined,
  }),
  useNavigate: () => mocks.navigate,
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));

// A página do design system não entra: aqui interessa só o que o contêiner monta para ela.
let pageProps: RoleplayCampaignPageProps | null = null;
vi.mock("@rede-enois/design-system/domain", () => ({
  RoleplayCampaignPage: (props: RoleplayCampaignPageProps) => {
    pageProps = props;
    return null;
  },
}));

// Só o DELETE interessa aqui: a página do design system vira um stub e a campanha vem do cache.
vi.mock("@/lib/api", () => ({
  callsApi: { join: vi.fn() },
  roleplayApi: { delete: mocks.excluir },
}));

const SLUG = "campanha-teste-997";
const CAMPAIGN_ID = "roleplay_campaign_1";

function campaignCom(patch: Partial<Campaign> = {}): Campaign {
  return {
    id: CAMPAIGN_ID,
    slug: SLUG,
    name: "Campanha Teste 997",
    description: null,
    setting: null,
    gameSystem: "d20-generico",
    systemFamily: "D20",
    visibility: "PUBLIC",
    status: "ACTIVE",
    members: 1,
    viewerRole: "GAME_MASTER",
    joined: true,
    createdAt: "2026-11-18T00:00:00Z",
    ...patch,
  };
}

const botoes = (texto: string) =>
  [...document.querySelectorAll("button")].filter((node) => node.textContent?.trim() === texto);
const botao = (texto: string) => botoes(texto)[0];

async function clicar(botao: HTMLButtonElement | undefined) {
  await act(async () => {
    botao?.click();
    await Promise.resolve();
  });
}

async function confirmar() {
  // O ConfirmDialog é montado em portal: o diálogo com o mesmo rótulo aparece por último.
  await clicar(botoes("Excluir campanha").at(-1));
}

/** A recusa é assíncrona: o aviso entra no diálogo depois que a mutação assenta. */
async function waitForError() {
  for (let tentativa = 0; tentativa < 50; tentativa++) {
    if (document.body.textContent?.includes("Não foi possível excluir a campanha.")) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  }
}

describe("Campanha de RPG: excluir (#1338)", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  async function montar(campaign: Campaign) {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    pageProps = null;
    document.body.innerHTML = "";
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: {
        queries: { staleTime: Infinity, retry: false },
        mutations: { retry: false },
      },
    });
    client.setQueryData(["roleplay", "campaign", SLUG], campaign);
    client.setQueryData(["roleplay", "tables", CAMPAIGN_ID], { items: [], nextCursor: null });
    client.setQueryData(["roleplay", "members", CAMPAIGN_ID], { items: [], nextCursor: null });
    const Page = Route.options.component!;
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Page />
        </QueryClientProvider>,
      ),
    );
  }

  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    mocks.navigate.mockReset();
    mocks.toast.mockReset();
    mocks.excluir.mockReset();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  it("o mestre confirma e a campanha some pelo slug, voltando para a lista", async () => {
    mocks.excluir.mockResolvedValue({ id: SLUG, status: "DELETED" });
    await montar(campaignCom());

    const abrir = botao("Excluir campanha");
    expect(abrir).toBeTruthy();
    await clicar(abrir);
    await confirmar();

    expect(mocks.excluir).toHaveBeenCalledWith(SLUG);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/roleplay" });
    expect(mocks.toast).toHaveBeenCalledWith("Campanha excluída.");
  });

  it("o jogador não vê o botão de excluir", async () => {
    await montar(campaignCom({ viewerRole: "PLAYER" }));
    expect(botao("Excluir campanha")).toBeUndefined();
  });

  it("quando o back recusa, o diálogo continua aberto com o aviso", async () => {
    mocks.excluir.mockRejectedValue(new Error("falhou"));
    await montar(campaignCom());

    await clicar(botao("Excluir campanha"));
    await confirmar();
    await waitForError();

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Não foi possível excluir a campanha.");
    expect(botoes("Excluir campanha")).toHaveLength(2);
  });
});
