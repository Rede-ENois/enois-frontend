// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { Notification } from "@/types/application/notification/notification";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useNotificationsPanel } from "./use-notifications-panel";

vi.mock("@/lib/api", () => ({ notificationsApi: {}, networkApi: {} }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => () => {} }));
vi.mock("@/lib/use-personalization", () => ({
  useDisabledModules: () => new Set(),
}));
vi.mock("@rede-enois/design-system/ui", () => ({
  useToast: () => ({ toast: () => {} }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function notification(kind: string): Notification {
  return {
    id: kind,
    kind,
    actorId: null,
    actorName: null,
    actorUsername: null,
    actorAvatar: null,
    title: "Aviso",
    body: "Aviso de teste",
    createdAt: "2024-01-01T12:00:00Z",
    read: false,
    href: "/feed",
    ctaLabel: "Ver",
  };
}

function Probe({
  items,
  onPanel,
}: {
  items: Notification[];
  onPanel: (panel: ReturnType<typeof useNotificationsPanel>) => void;
}) {
  onPanel(useNotificationsPanel(items, { requestsEnabled: false }));
  return null;
}

describe("avisos que têm canal próprio", () => {
  let root: Root;
  let client: QueryClient;
  let host: HTMLDivElement;
  let panel: ReturnType<typeof useNotificationsPanel>;

  beforeEach(() => {
    client = new QueryClient();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    client.clear();
    host.remove();
  });

  it("não aparecem na lista, em maiúsculas ou minúsculas", () => {
    const items = [
      "CONNECTION_REQUEST",
      "NEW_MESSAGE",
      "NEW_WORK_MESSAGE",
      "connection_request",
      "new_message",
      "new_work_message",
      "NEW_REACTION",
    ].map(notification);

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <Probe
            items={items}
            onPanel={(state) => {
              panel = state;
            }}
          />
        </QueryClientProvider>,
      );
    });

    expect(panel.notifications.map(({ kind }) => kind)).toEqual(["NEW_REACTION"]);
  });
});
