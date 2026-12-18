import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  build: {
    rollupOptions: {
      input: {
        dashboard: "dashboard.html",
        popup: "popup.html",
        background: "src/background.ts",
      },
      output: { entryFileNames: "[name].js" },
    },
  },
  test: { include: ["tests/**/*.test.*"], environment: "jsdom" },
});
