import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Servidor mínimo do smoke de navegador real: serve a fixture HTML e transforma os módulos
// TypeScript do app diretamente, sem subir SSR/rotas nem depender do backend.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
    fs: { allow: [fileURLToPath(new URL(".", import.meta.url))] },
  },
});
