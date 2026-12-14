import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import { WorldStore } from "../src/world_store";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outPath = path.join(rootDir, "public", "static-world.json");

// Use an ephemeral temp file so we export strictly the clean seeded Bloxisland town
// with zero visitor cookies, zero IP hashes, and zero private user data.
const tmpPath = path.join(os.tmpdir(), `bloxisland-seed-${process.pid}.json`);
try {
  const store = new WorldStore({
    getEnv: () => ({
      WORLD_STATE_PATH: tmpPath,
    }),
    onBroadcast: () => {},
  });
  const snapshot = store.getWorldSnapshot("static-guest", "2026-01-01");
  const cleanSnapshot = {
    ...snapshot,
    myCreationId: null,
    myActiveJob: null,
    queueDepth: 0,
    staticMode: true,
  };
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(cleanSnapshot));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(
    `Exported public/static-world.json (${kb} KB, ${cleanSnapshot.creations.length} seeded buildings)`,
  );
} finally {
  if (fs.existsSync(tmpPath)) {
    fs.rmSync(tmpPath, { force: true });
  }
}
