import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  // React's newer JSX (only gizmo-stories/ uses JSX: Gizmo's stories, from his Next site)
  esbuild: { jsx: "automatic" },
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
        "gizmo-stories": resolve(import.meta.dirname, "gizmo-stories/index.html"),
      },
    },
  },
});
