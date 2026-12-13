import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Lets the article page import ../knowledge/articles/*.md as raw text.
  server: { port: 5173, fs: { allow: [".."] } },
});
