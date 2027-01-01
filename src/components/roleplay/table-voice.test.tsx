// @vitest-environment jsdom
import { type ReactNode, act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { Route } from "@/routes/roleplay.$slug";
import type { Campaign } from "@/types/application/roleplay/campaign";
import type {
  RoleplayCampaignPageProps,
  RoleplayTableView,
} from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  openCalls: vi.fn(async () => {}),
  tables: vi.fn(),
  members: vi.fn(),
  tableState: vi.fn(),
  openVoiceCallOfTable: vi.fn(),
  openTableVoice: vi.fn(),
}));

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
vi.mock("@/components/calls/calls-provider", () => ({
  useCalls: () => ({ open: mocks.openCalls }),
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/api", () => ({
  callsApi: { join: vi.fn() },
  roleplayApi: {
    tables: mocks.tables,
    members: mocks.members,
    tableState: mocks.tableState,
    openVoiceCallOfTable: mocks.openVoiceCallOfTable,
    openTableVoice: mocks.openTableVoice,
  },
}));

let pageProps: RoleplayCampaignPageProps | null = null;
vi.mock("@rede-enois/design-system/domain", () => ({
  RoleplayCampaignPage: (props: RoleplayCampaignPageProps) => {
    pageProps = props;
    return null;
  },
}));

const SLUG = "campanha-teste-997";
const CAMPAIGN_ID = "roleplay_campaign_1";
const TABLE_ID = "table-1";

function campaign(role: "GAME_MASTER" | "PLAYER"): Campaign {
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
    viewerRole: role,
    joined: true,
    createdAt: "2026-11-18T00:00:00Z",
  };
}

const table = {
  id: TABLE_ID,
  campaignId: CAMPAIGN_ID,
  name: "Mesa da taverna",
  ownerId: "user-1",
  voiceRoomId: null,
  open: true,
  createdAt: "2026-11-18T00:00:00Z",
};

const tableView: RoleplayTableView = {
  id: TABLE_ID,
  name: "Mesa da taverna",
  voiceOpen: false,
  scene: null,
  turnOrder: [],
  activeTurn: null,
  canAdvanceTurn: false,
};

let root: Root | null = null;
let host: HTMLDivElement | null = null;
let client: QueryClient | null = null;

async function settle(check: () => boolean) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (check()) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  }
}

async function mount(role: "GAME_MASTER" | "PLAYER") {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  pageProps = null;
  document.body.innerHTML = "";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(["roleplay", "campaign", SLUG], campaign(role));
  const Page = Route.options.component!;
  await act(async () => {
    root!.render(
      <QueryClientProvider client={client!}>
        <Page />
      </QueryClientProvider>,
    );
  });
  await settle(() => Boolean(pageProps?.panels?.tables.tables.length));
}

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.toast.mockReset();
  mocks.openCalls.mockReset();
  mocks.openCalls.mockResolvedValue(undefined);
  mocks.tables.mockReset();
  mocks.tables.mockResolvedValue({ items: [table], nextCursor: null });
  mocks.members.mockReset();
  mocks.members.mockResolvedValue({ items: [], nextCursor: null });
  mocks.tableState.mockReset();
  mocks.tableState.mockResolvedValue({
    tableId: TABLE_ID,
    turnOrder: [],
    activeTurnUserId: null,
    turnStartedAt: null,
    scene: null,
    updatedAt: "2026-11-18T00:00:00Z",
  });
  mocks.openVoiceCallOfTable.mockReset();
  mocks.openTableVoice.mockReset();
});

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  host?.remove();
  host = null;
  client?.clear();
  client = null;
  pageProps = null;
});

async function joinVoice() {
  await act(async () => {
    pageProps?.panels?.tables.onJoinVoice(tableView);
    await Promise.resolve();
  });
}

describe("Voz da mesa pelo P2P nativo", () => {
  it("mestre sem voz aberta cria a chamada e entra nela", async () => {
    mocks.openVoiceCallOfTable.mockResolvedValue(null);
    mocks.openTableVoice.mockImplementation(async () => {
      mocks.openVoiceCallOfTable.mockResolvedValue({ id: "call_new" });
      return { id: "call_new" };
    });
    await mount("GAME_MASTER");
    await settle(() => mocks.openVoiceCallOfTable.mock.calls.length > 0);

    await joinVoice();
    await settle(() => mocks.openCalls.mock.calls.length === 1);

    expect(mocks.openTableVoice).toHaveBeenCalledWith(CAMPAIGN_ID, TABLE_ID);
    expect(mocks.openCalls).toHaveBeenCalledWith("call_new");
    expect(mocks.toast).not.toHaveBeenCalled();
    await settle(() => pageProps?.panels?.tables.tables[0]?.voiceOpen === true);
    expect(pageProps?.panels?.tables.tables[0]?.voiceOpen).toBe(true);
    expect(pageProps?.panels?.tables.joiningVoiceId).toBeNull();
  });

  it("jogador entra na chamada que já está aberta sem tentar abrir outra", async () => {
    mocks.openVoiceCallOfTable.mockResolvedValue({ id: "call_open" });
    await mount("PLAYER");
    await settle(() => pageProps?.panels?.tables.tables[0]?.voiceOpen === true);

    await joinVoice();
    await settle(() => mocks.openCalls.mock.calls.length === 1);

    expect(mocks.openCalls).toHaveBeenCalledWith("call_open");
    expect(mocks.openTableVoice).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(pageProps?.panels?.tables.joiningVoiceId).toBeNull();
  });

  it("jogador sem chamada aberta recebe o aviso de que só o mestre abre", async () => {
    mocks.openVoiceCallOfTable.mockResolvedValue(null);
    await mount("PLAYER");
    await settle(() => mocks.openVoiceCallOfTable.mock.calls.length > 0);

    await joinVoice();
    await settle(() => mocks.toast.mock.calls.length === 1);

    expect(mocks.openVoiceCallOfTable).toHaveBeenCalledWith(CAMPAIGN_ID, TABLE_ID);
    expect(mocks.openTableVoice).not.toHaveBeenCalled();
    expect(mocks.openCalls).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      "Só o mestre da campanha pode abrir a voz da mesa.",
      "error",
    );
    expect(pageProps?.panels?.tables.joiningVoiceId).toBeNull();
  });

  it("erro ao entrar na voz avisa e limpa o estado de entrada", async () => {
    mocks.openVoiceCallOfTable.mockResolvedValue({ id: "call_open" });
    mocks.openCalls.mockRejectedValueOnce(new Error("offline"));
    await mount("PLAYER");
    await settle(() => pageProps?.panels?.tables.tables[0]?.voiceOpen === true);

    await joinVoice();
    await settle(() => mocks.toast.mock.calls.length === 1);

    expect(mocks.toast).toHaveBeenCalledWith("Não foi possível entrar na voz da mesa.", "error");
    expect(pageProps?.panels?.tables.joiningVoiceId).toBeNull();
  });
});
