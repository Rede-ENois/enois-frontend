import tailwindcss from "@tailwindcss/vite";
import { URL, fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const fixture = (name: string) => fileURLToPath(new URL(`./e2e/fixture/${name}`, import.meta.url));

// Servidor mínimo do smoke de navegador real: serve a fixture HTML e transforma os módulos
// TypeScript do app diretamente, sem subir SSR/rotas nem depender do backend. O plugin do
// Tailwind entra para os jogos das fixtures rodarem com o CSS real (arena, HUD e animações); os
// stubs de TanStack Start/Router deixam o container real do jogo montar sem o runtime de rotas.
export default defineConfig({
  plugins: [tailwindcss()],
  resolve: {
    alias: [
      {
        find: /^@tanstack\/react-start\/server$/,
        replacement: fixture("tanstack-start-server-stub.ts"),
      },
      { find: /^@tanstack\/react-start$/, replacement: fixture("tanstack-start-stub.ts") },
      { find: /^@tanstack\/react-router$/, replacement: fixture("tanstack-router-stub.ts") },
      { find: /^@\//, replacement: `${fileURLToPath(new URL("./src", import.meta.url))}/` },
    ],
  },
  server: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
    fs: { allow: [fileURLToPath(new URL(".", import.meta.url))] },
  },
});
