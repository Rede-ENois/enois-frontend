import { createElement } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import "@/styles.css";
import { createRoot } from "react-dom/client";

import { ExperienciasHubPage } from "@/components/experiencias/experiencias-hub-page";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});
const host = document.getElementById("experiencias-root");
if (host) {
  createRoot(host).render(
    createElement(QueryClientProvider, { client }, createElement(ExperienciasHubPage)),
  );
}
