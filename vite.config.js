import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: "es2020",
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        v1: resolve(import.meta.dirname, "v1/index.html"),
        v2: resolve(import.meta.dirname, "v2/index.html"),
        icecream: resolve(import.meta.dirname, "icecream/index.html"),
        archive: resolve(import.meta.dirname, "archive/index.html"),
        pluck: resolve(import.meta.dirname, "pluck/index.html"),
      },
    },
  },
});
