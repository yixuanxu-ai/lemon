import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Relative base so the build works on GitHub Pages under /<repo>/ and from server.mjs.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: { main: path.resolve(__dirname, "index.html"), chat: path.resolve(__dirname, "chat.html"), blog: path.resolve(__dirname, "blog.html"), login: path.resolve(__dirname, "login.html"), status: path.resolve(__dirname, "status.html"), console: path.resolve(__dirname, "console.html") },
    },
  },
  server: { proxy: { "/api": "http://127.0.0.1:8787", "/v1": "http://127.0.0.1:8787" } },
})
