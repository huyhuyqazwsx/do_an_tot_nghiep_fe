import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Để dùng ngrok: VITE_API_URL=https://nodal-overlusciously-kimberlie.ngrok-free.app npm run dev
const API_TARGET =
  process.env.VITE_API_URL ?? "http://localhost:3000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  assetsInclude: ["**/*.svg", "**/*.csv"],
  server: {
    proxy: {
      "/api": {
        target: API_TARGET,
        changeOrigin: true,
        // Cần header này để ngrok không chặn request
        headers: { "ngrok-skip-browser-warning": "true" },
      },
    },
  },
});
