import { defineConfig } from "vite";

export default defineConfig({
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  build: {
    outDir: "dist",
    target: "es2022",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Split the Three.js vendor bundle into its own chunk so app-code
        // iterations can reuse the long-lived cached vendor file.
        // (Rolldown expects manualChunks as a function, not an object map.)
        manualChunks(id: string) {
          if (id.includes("node_modules/three") || id.includes("node_modules\\three")) {
            return "three";
          }
          return undefined;
        },
      },
    },
  },
});
