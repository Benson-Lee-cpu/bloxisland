# Bloxisland — 3D Roblox Town

A multiplayer 3D voxel town (Three.js + TypeScript server) with enterable
buildings, drivable cars/boats/a plane, playable Roblox-style mini-games
(Mega Obby, Pet Simulator 99, DOORS, Disaster Survival, Blox Fruits),
customizable blocky avatars, NPC villagers — and AI building: describe a
creation (or upload a photo) and an AI model sculpts it into the shared
world in real time.

## Run locally

Prerequisites: Node.js 20+

```bash
npm install
npm run dev        # http://localhost:3000
```

### Optional: enable AI building

The server uses an **OpenAI-compatible** chat-completions gateway.
Copy `.env.example` to `.env.local` and set:

```bash
AI_API_KEY=...                          # your gateway key (never paste it in chat)
AI_BASE_URL=https://api.ithu.tw/v1      # THU gateway (default); or https://api.openai.com/v1
```

The server loads `.env.local` automatically, discovers available models
from the gateway's `/models` catalog, and cascades primary → fallback →
discovered models with health-based ordering. Without a key, everything
except AI building works (the Build button surfaces a clear error).

Model defaults for the THU gateway are `coder` (primary), `vibe`
(fallback and mini-game opponent); override via `ARGON_MODEL` /
`FALLBACK_MODEL` / `MINIGAME_MODEL` — see `.env.example`. Photo-based
building needs a vision-capable model in the cascade (THU:
`nemotron-3.5-super-vl`).

World state persists to `./data/world-state.json` (override with
`WORLD_STATE_PATH`).

## Controls

| Input | Action |
|---|---|
| WASD / drag | Move / orbit camera (Pan, Orbit, Walk modes) |
| Space | Jump (car: handbrake drift) |
| E | Enter building / vehicle, pick up |
| F / click | Attack / fire weapon |
| H | HUSS! emote (also honks in vehicles) |
| R | Obby checkpoint / reset vehicle |
| P | BloxPhone (BloxTok, Jason/Lucia, valet) |
| C | Switch Jason / Lucia |

## Scripts

- `npm run dev` — dev server (Vite middleware + API + multiplayer socket) on port 3000
- `npm run build` — production frontend build to `dist/`
- `npm run start` — production server serving `dist/`
- `npm run lint` — type-check the server (`tsc --noEmit`)

## Layout

- `index.html` + `public/styles.css` — HUD / UI chrome
- `client/` — vanilla-JS Three.js frontend (world engine + game systems)
- `server.ts` — HTTP/API/WebSocket server
- `src/` — TypeScript server: world store, AI sculpt pipeline
  (director → sculptor → critic → audit), OpenAI-compatible model
  cascade (`src/ai_models.ts`), multiplayer hub
