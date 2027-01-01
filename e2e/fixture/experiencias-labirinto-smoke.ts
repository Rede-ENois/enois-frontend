import { createElement } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import "@/styles.css";
import { createRoot } from "react-dom/client";

import { ExperienciasLabirintoPage } from "@/components/experiencias/experiencias-labirinto-page";

const client = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 5 * 60_000 },
    mutations: { retry: false },
  },
});
const host = document.getElementById("experiencias-root");
if (host) {
  createRoot(host).render(
    createElement(QueryClientProvider, { client }, createElement(ExperienciasLabirintoPage)),
  );
}
