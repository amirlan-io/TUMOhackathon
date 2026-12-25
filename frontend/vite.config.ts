import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ command, mode }) => ({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/recharts/")) return "charts";
        },
      },
    },
  },
  plugins: [react(), tailwind()],
  define: { __DEMO__: JSON.stringify(command === "serve" && mode === "demo") },
  server: {
    host: "127.0.0.1",
    proxy: Object.fromEntries(
      ["/api", "/maps"].map((k) => [
        k,
        {
          target: process.env.API_TARGET || "http://127.0.0.1:8787",
          changeOrigin: false,
        },
      ]),
    ),
  },
}));
