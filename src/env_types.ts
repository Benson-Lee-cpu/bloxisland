import fs from "node:fs";
import path from "node:path";

export interface AppEnv {
  GEMINI_API_KEY?: string;
  CREATOR_HMAC_SECRET?: string;
  HYDROGEN_MODEL?: string;
  HYDROGEN_MODELS?: string;
  ARGON_MODEL?: string;
  FALLBACK_MODEL?: string;
  MINIGAME_MODEL?: string;
  WORLD_STATE_PATH?: string;
}

// Default models are real, publicly available Gemini models. The optional
// "Hydrogen" family is only used when a hydrogen-* model is explicitly
// configured via env or discovered in the API key's model catalog — there
// is no bogus hardcoded probe list that wastes time on 404s.
export const DEFAULT_PRIMARY_MODEL = "gemini-2.5-pro";
export const DEFAULT_FALLBACK_MODEL = "gemini-2.5-flash";
export const DEFAULT_MINIGAME_MODEL = "gemini-2.5-flash-lite";

let envFilesLoaded = false;

/**
 * Minimal .env loader (no dependency): reads `.env.local` then `.env` from
 * the project root (process.cwd()) once, without overriding variables that
 * are already present in the real process environment. This makes the
 * documented `GEMINI_API_KEY=...` in `.env.local` actually take effect.
 */
export function loadEnvFilesOnce(): void {
  if (envFilesLoaded) return;
  envFilesLoaded = true;
  for (const fileName of [".env.local", ".env"]) {
    const filePath = path.join(process.cwd(), fileName);
    let content: string;
    try {
      content = fs.readFileSync(filePath, "utf8");
    } catch {
      continue;
    }
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
      if (process.env[key] !== undefined) continue;
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
}

function sanitizeSecretApiKey(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  if (
    trimmed === "MY_GEMINI_API_KEY" ||
    trimmed === "YOUR_GEMINI_API_KEY" ||
    trimmed.startsWith("TODO") ||
    trimmed.startsWith("PLACEHOLDER")
  ) {
    return "";
  }
  return trimmed;
}

export function resolveRuntimeEnv(): AppEnv {
  loadEnvFilesOnce();
  const resolvedApiKey = sanitizeSecretApiKey(process.env.GEMINI_API_KEY);

  return {
    GEMINI_API_KEY: resolvedApiKey || undefined,
    CREATOR_HMAC_SECRET: process.env.CREATOR_HMAC_SECRET?.trim() || undefined,
    // Legacy env names kept for compatibility; empty = rely on API catalog discovery.
    HYDROGEN_MODEL: process.env.HYDROGEN_MODEL?.trim() || undefined,
    HYDROGEN_MODELS: process.env.HYDROGEN_MODELS?.trim() || undefined,
    ARGON_MODEL: process.env.ARGON_MODEL?.trim() || DEFAULT_PRIMARY_MODEL,
    FALLBACK_MODEL: process.env.FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL,
    MINIGAME_MODEL: process.env.MINIGAME_MODEL?.trim() || DEFAULT_MINIGAME_MODEL,
    WORLD_STATE_PATH: process.env.WORLD_STATE_PATH?.trim() || undefined,
  };
}
