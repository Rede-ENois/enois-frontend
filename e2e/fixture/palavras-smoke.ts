import { Fragment, createElement } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import "@/styles.css";
import { createRoot } from "react-dom/client";

import { DailyWord } from "@/components/daily-word";
import { MinigamesBackLink } from "@/components/design-system/minigames-back-link";

const client = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 5 * 60_000 },
    mutations: { retry: false },
  },
});
const host = document.getElementById("palavras-root");
if (host) {
  createRoot(host).render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(Fragment, null, createElement(MinigamesBackLink), createElement(DailyWord)),
    ),
  );
}
