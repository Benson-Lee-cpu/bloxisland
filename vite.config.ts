import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  build: {
    outDir: "dist",
    target: "es2022",
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        // Rolldown code splitting: three.js vendor gets its own long-lived
        // cached chunk; the voxel game-systems (vehicles, games, weapons,
        // audio…) form a second chunk so neither file dominates probing.
        codeSplitting: {
          groups: [
            { name: "three", test: /node_modules[\/\\]three[\/\\]/ },
            {
              name: "game-systems",
              // audio/huss/interactive/weapons/gta_vehicles/roblox_games/
              // physics_sandbox/seasons_system are dynamically imported
              // (lazy) and must stay out of this eager chunk.
              test: /client[\/\\]voxel[\/\\](?!meadow_engine\.js|vox\.js|island_geo\.js|sky_dome\.js|signboard\.js|vehicle_physics\.js|audio_engine\.js|huss_scene\.js|interactive_games\.js|weapons_system\.js|gta_vehicles\.js|roblox_games\.js|physics_sandbox\.js|seasons_system\.js)/,
            },
          ],
        },
      },
    },
  },
});
