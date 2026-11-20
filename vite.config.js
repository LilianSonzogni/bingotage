import { defineConfig } from "vite";

// The interface, built from src/client into dist/.
export default defineConfig({
  root: "src/client",
  build: {
    outDir: "../../dist",
    emptyOutDir: true,
  },
});
