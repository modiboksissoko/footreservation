import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Chaque service Express est exposé derrière un préfixe /api/<service>.
// Le proxy évite les problèmes de CORS en développement.
const cible = (port) => ({
  target: `http://localhost:${port}`,
  changeOrigin: true,
  rewrite: (chemin) => chemin.replace(/^\/api\/[a-z]+/, ""),
});

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      "/api/utilisateurs": cible(8081),
      "/api/terrains": cible(8082),
      "/api/reservations": cible(8083),
      "/api/paiements": cible(8084),
      "/api/notifications": cible(8085),
      "/api/disponibilites": cible(8086),
    },
  },
});
