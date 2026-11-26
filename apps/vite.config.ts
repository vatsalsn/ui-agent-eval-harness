// Vite multi-page config — each test app is its own HTML entry point.
// Why multi-page: agents navigate to a specific URL per task; each page
// is self-contained so there is no shared state between tasks.
import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  root: ".",
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        select: resolve(__dirname, "select/index.html"),
        menu: resolve(__dirname, "menu/index.html"),
        splitBtn: resolve(__dirname, "split-btn/index.html"),
        table: resolve(__dirname, "table/index.html"),
        modal: resolve(__dirname, "modal/index.html"),
      },
    },
  },
  server: {
    port: 5173,
    // Forward API calls to the mock backend so the test pages never need
    // to know the backend port.
    proxy: {
      "/api": "http://localhost:3100",
      "/__state": "http://localhost:3100",
      "/__reset": "http://localhost:3100",
    },
  },
});
