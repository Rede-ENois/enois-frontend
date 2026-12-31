// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import type { NetworkUser } from "@/types/application/network/network-user";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/profile/profile-peek", () => ({
  ProfilePeek: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <span className={className}>{children}</span>
  ),
}));

vi.mock("@rede-enois/design-system/domain", () => ({
  StyledName: ({ name }: { name: string }) => <span>{name}</span>,
  UserAvatar: ({ alt }: { alt?: string | null }) => <span>{alt}</span>,
}));

vi.mock("@rede-enois/design-system/ui", () => ({
  SearchField: ({
    value,
    onChange,
    placeholder,
  }: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
  }) => (
    <input
      type="search"
      aria-label={placeholder}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
  EmptyState: ({ title, description }: { title: string; description?: string }) => (
    <div>
      <p>{title}</p>

      <p>{description}</p>
    </div>
  ),
  LoadingState: () => <p>carregando</p>,
}));

const { RedeConnectionsSection, RedeSuggestionsSection } = await import("./rede-views");

function makeUser(index: number, overrides: Partial<NetworkUser> = {}): NetworkUser {
  const padded = String(index).padStart(2, "0");
  return {
    id: `user-${padded}`,
    username: `conexao${padded}`,
    name: `Conexão ${padded}`,
    headline: `Cabeçalho ${padded}`,
    avatar: null,
    connections: 0,
    followers: 0,
    connected: true,
    ...overrides,
  };
}

/** 30 conexões: as três primeiras com nome/@ próprios para a busca; o resto genérico. */
const connections: NetworkUser[] = [
  makeUser(1, { name: "Ana Souza", username: "anasouza" }),
  makeUser(2, { name: "João Pereira", username: "joaop" }),
  makeUser(3, { name: "Maria Lima", username: "maria.lima" }),
  ...Array.from({ length: 27 }, (_, index) => makeUser(index + 4)),
];

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("RedeConnectionsSection", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  async function render(users: NetworkUser[], onRemove = vi.fn()) {
    await act(async () =>
      root.render(<RedeConnectionsSection connections={users} onRemove={onRemove} />),
    );
    return onRemove;
  }

  const cards = () => [...host.querySelectorAll("article")];
  const button = (label: string): HTMLButtonElement | undefined =>
    [...host.querySelectorAll<HTMLButtonElement>("button")].find((element) =>
      element.textContent?.includes(label),
    );

  async function type(value: string) {
    const input = host.querySelector<HTMLInputElement>("input[type=search]");
    expect(input).toBeTruthy();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    await act(async () => {
      setter?.call(input, value);
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  it("desenha só a primeira leva de conexões e carrega o resto sob pedido", async () => {
    await render(connections);

    expect(host.textContent).toContain(texts.network.connectionsTitle(30));
    expect(cards()).toHaveLength(24);
    expect(host.textContent).toContain(texts.network.showing(24, 30));
    expect(host.textContent).not.toContain("Conexão 30");

    await act(async () => button(texts.network.loadMore)!.click());

    expect(cards()).toHaveLength(30);
    expect(host.textContent).toContain("Conexão 30");
    expect(button(texts.network.loadMore)).toBeUndefined();
  });

  it("busca por nome ou @usuário sem contar caixa nem acento", async () => {
    await render(connections);

    await type("JOAO");
    expect(cards()).toHaveLength(1);
    expect(host.textContent).toContain("João Pereira");
    expect(host.textContent).toContain(texts.network.searchCount(1));
    expect(button(texts.network.loadMore)).toBeUndefined();

    await type("@maria.lima");
    expect(cards()).toHaveLength(1);
    expect(host.textContent).toContain("Maria Lima");

    await type("souza");
    expect(cards()).toHaveLength(1);
    expect(host.textContent).toContain("Ana Souza");
  });

  it("mostra o vazio da busca quando nada bate e volta às conexões ao limpar", async () => {
    await render(connections);

    await type("ninguém com esse nome");
    expect(cards()).toHaveLength(0);
    expect(host.textContent).toContain(texts.network.searchEmptyTitle);
    expect(host.textContent).toContain(texts.network.searchEmptyDescription);
    expect(host.textContent).not.toContain(texts.network.searchCount(0));

    await type("");
    expect(cards()).toHaveLength(24);
    expect(host.textContent).not.toContain(texts.network.searchEmptyTitle);
  });

  it("digitar depois de carregar mais volta à primeira leva do novo resultado", async () => {
    await render(connections);
    await act(async () => button(texts.network.loadMore)!.click());
    expect(cards()).toHaveLength(30);

    await type("conexao");

    // 27 conexões genéricas (3 a 30) batem com "conexao"; a leva volta a 24.
    expect(cards()).toHaveLength(24);
    expect(host.textContent).toContain(texts.network.searchCount(27));
    expect(host.textContent).toContain(texts.network.showing(24, 27));
    expect(button(texts.network.loadMore)).toBeDefined();
  });

  it("pede a remoção da conexão clicada", async () => {
    const onRemove = await render(connections);

    await act(async () => button(texts.network.remove)!.click());

    expect(onRemove).toHaveBeenCalledWith(connections[0]);
  });

  it("sem conexões não mostra busca nem lista", async () => {
    await render([]);

    expect(host.textContent).toContain(texts.network.connectionsEmpty);
    expect(host.querySelector("input")).toBeNull();
    expect(cards()).toHaveLength(0);
  });
});

describe("RedeSuggestionsSection", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  it("convida pela sugestão e mostra 'Convite enviado' desabilitado depois", async () => {
    const onInvite = vi.fn();
    const suggestions = [
      makeUser(1, { name: "Ana Souza", username: "anasouza", mutualConnections: 3 }),
    ];

    await act(async () =>
      root.render(
        <RedeSuggestionsSection
          suggestions={suggestions}
          loading={false}
          inviteStates={{}}
          onInvite={onInvite}
        />,
      ),
    );

    expect(host.textContent).toContain("3 conexões em comum");
    const connect = [...host.querySelectorAll("button")].find((element) =>
      element.textContent?.includes(texts.network.connect),
    )!;
    await act(async () => connect.click());
    expect(onInvite).toHaveBeenCalledWith("user-01");

    await act(async () =>
      root.render(
        <RedeSuggestionsSection
          suggestions={suggestions}
          loading={false}
          inviteStates={{ "user-01": "sent" }}
          onInvite={onInvite}
        />,
      ),
    );

    const sent = [...host.querySelectorAll("button")].find((element) =>
      element.textContent?.includes(texts.network.requested),
    )!;
    expect(sent).toBeDefined();
    expect(sent.disabled).toBe(true);
  });

  it("avisa quando o convite falha", async () => {
    await act(async () =>
      root.render(
        <RedeSuggestionsSection
          suggestions={[makeUser(1)]}
          loading={false}
          inviteStates={{ "user-01": "failed" }}
          onInvite={vi.fn()}
        />,
      ),
    );

    expect(host.textContent).toContain(texts.network.connectFailed);
  });
});
