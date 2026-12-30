// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { SupportAdminView } from "@/types/application/support/support-admin-view";
import type { SupportTicketData } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O painel recebe a conta do solicitante (`accountUsername`/`accountName`) e o e-mail mascarado.
 * O container monta o link para o perfil — a view do DS só desenha `accountHref` seguro.
 */

const mocks = vi.hoisted(() => ({
  adminList: vi.fn(),
  adminUpdate: vi.fn(),
  adminReply: vi.fn(),
  adminMessages: vi.fn(),
  toast: vi.fn(),
  tickets: null as null | SupportTicketData[],
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    supportApi: {
      adminList: (p: unknown) => mocks.adminList(p),
      adminUpdate: (id: string, data: unknown) => mocks.adminUpdate(id, data),
      adminReply: (id: string, message: string) => mocks.adminReply(id, message),
      adminMessages: (id: string) => mocks.adminMessages(id),
    },
  };
});

vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/domain")>();
  return {
    ...actual,
    SupportTicketsSection: (props: { tickets: SupportTicketData[] }) => {
      mocks.tickets = props.tickets;
      return <p>fila</p>;
    },
    TicketThread: () => null,
    TicketReply: () => null,
  };
});

vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: mocks.toast }) };
});

const { SupportTicketsSection } = await import("./support-tickets-section");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const COMPLETA = {
  id: "tk_1",
  userId: "u_1",
  subject: "Não consigo trocar o e-mail",
  message: "O código não chega.",
  contactEmail: "***",
  imageUrl: null,
  category: "ACCOUNT",
  status: "OPEN",
  adminReply: null,
  repliedBy: null,
  repliedAt: null,
  createdAt: "2026-12-25T12:00:00Z",
  githubIssueNumber: null,
  githubIssueUrl: null,
  accountUsername: "ana",
  accountName: "Ana Souza",
} satisfies SupportAdminView;

const ANONIMA: SupportAdminView = {
  ...COMPLETA,
  id: "tk_2",
  accountUsername: null,
  accountName: null,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  mocks.adminList.mockReset();
  mocks.tickets = null;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function render(
  tickets: SupportAdminView[],
  props?: { mode?: "history"; focusTicketId?: string; onClearFocus?: () => void },
) {
  mocks.adminList.mockResolvedValue(tickets);
  await act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <SupportTicketsSection {...props} />
      </QueryClientProvider>,
    ),
  );
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  if (!mocks.tickets) throw new Error("a visão ainda não renderizou");
  return mocks.tickets;
}

describe("SupportTicketsSection", () => {
  it("leva a conta do ticket para a view com o link do perfil e o e-mail mascarado", async () => {
    const tickets = await render([COMPLETA]);

    expect(tickets).toHaveLength(1);
    expect(tickets[0].accountUsername).toBe("ana");
    expect(tickets[0].accountName).toBe("Ana Souza");
    expect(tickets[0].accountHref).toBe("/perfil/ana");
    expect(tickets[0].contactEmail).toBe("***");
  });

  it("codifica o handle no link do perfil", async () => {
    const tickets = await render([{ ...COMPLETA, accountUsername: "ana&b=1" }]);

    expect(tickets[0].accountHref).toBe("/perfil/ana%26b%3D1");
  });

  it("sem conta (removida) não há username nem link", async () => {
    const tickets = await render([ANONIMA]);

    expect(tickets[0].accountUsername).toBeNull();
    expect(tickets[0].accountName).toBeNull();
    expect(tickets[0].accountHref).toBeNull();
  });

  it("o histórico também mostra a conta", async () => {
    const tickets = await render([{ ...COMPLETA, id: "tk_3", status: "CLOSED" }], {
      mode: "history",
    });

    expect(tickets.map((t) => t.accountHref)).toEqual(["/perfil/ana"]);
  });

  it("notificação com ticket na URL mostra só o chamado em foco para aprovar", async () => {
    const tickets = await render([COMPLETA, { ...COMPLETA, id: "tk_2" }], {
      focusTicketId: "tk_2",
      onClearFocus: vi.fn(),
    });

    expect(tickets.map((t) => t.id)).toEqual(["tk_2"]);
    expect(container.textContent).toContain("tk_2");
    expect(container.textContent).toContain("Mostrando o chamado");
  });
});
