import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served from https://spendrax.github.io/Side-Quest/ (GitHub Pages).
export default defineConfig({
  base: "/Side-Quest/",
  plugins: [react()],
});
