import nodeCrypto from "node:crypto";
import { redactSecrets, safeLogWarn } from "./security";

// ---------------------------------------------------------------------------
// OpenAI-compatible provider (chat completions protocol).
// This is the ONLY provider the server talks to now: point AI_BASE_URL at
// any OpenAI-compatible gateway (default: THU https://api.ithu.tw/v1) and
// AI_API_KEY at its key. Model ids are validated against the gateway's
// live /models catalog when available.
// ---------------------------------------------------------------------------

export const DEFAULT_OPENAI_BASE_URL = "https://api.ithu.tw/v1";

export function resolveOpenAiBaseUrl(explicit?: string): string {
  const raw = (
    explicit?.trim() ||
    process.env.AI_BASE_URL?.trim() ||
    process.env.OPENAI_BASE_URL?.trim() ||
    DEFAULT_OPENAI_BASE_URL
  ).replace(/\/+$/, "");
  return raw;
}

function openAiChatCompletionsUrl(baseUrl: string): string {
  return baseUrl.endsWith("/chat/completions")
    ? baseUrl
    : `${baseUrl}/chat/completions`;
}

export async function callOpenAiChatCompletion(opts: {
  apiKey: string;
  baseUrl?: string;
  model: string;
  systemPrompt: string;
  userText?: string;
  userParts?: Record<string, unknown>[];
  temperature?: number;
  maxTokens: number;
  timeoutMs: number;
}): Promise<SingleAttemptOutcome> {
  const t0 = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  const baseUrl = resolveOpenAiBaseUrl(opts.baseUrl);

  const userContent: Record<string, unknown>[] = [];
  if (opts.userText) {
    userContent.push({ type: "text", text: opts.userText });
  }
  for (const part of opts.userParts ?? []) {
    if (typeof part.text === "string") {
      userContent.push({ type: "text", text: part.text });
    } else if (
      part.inlineData &&
      typeof part.inlineData === "object" &&
      typeof (part.inlineData as { data?: unknown }).data === "string" &&
      typeof (part.inlineData as { mimeType?: unknown }).mimeType === "string"
    ) {
      const inline = part.inlineData as { mimeType: string; data: string };
      userContent.push({
        type: "image_url",
        image_url: { url: `data:${inline.mimeType};base64,${inline.data}` },
      });
    }
  }
  if (userContent.length === 0) {
    userContent.push({ type: "text", text: "" });
  }

  const body: Record<string, unknown> = {
    model: opts.model,
    messages: [
      { role: "system", content: opts.systemPrompt },
      { role: "user", content: userContent },
    ],
    // Streaming is required, not optional: some OpenAI-compatible gateways
    // (e.g. THU) return `content: null` plus a hallucinated tool_call in
    // non-streaming mode, while streamed deltas carry the real text output.
    stream: true,
  };
  if (typeof opts.temperature === "number") body.temperature = opts.temperature;
  if (opts.maxTokens > 0) body.max_tokens = opts.maxTokens;

  try {
    const res = await fetch(openAiChatCompletionsUrl(baseUrl), {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${opts.apiKey}`,
        "User-Agent": "bloxisland/1.0",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      clearTimeout(timer);
      const errBody = await res.text().catch(() => "");
      let reason = `HTTP ${res.status}: ${redactSecrets(errBody.slice(0, 200), [opts.apiKey])}`;
      try {
        const parsed = JSON.parse(errBody) as {
          error?: { message?: string; code?: string };
        };
        if (parsed?.error?.message) {
          reason = `HTTP ${res.status}: ${redactSecrets(parsed.error.message.slice(0, 200), [opts.apiKey])}`;
        }
      } catch {
        // Non-JSON error body: keep the truncated raw reason above.
      }
      return { ok: false, httpStatus: res.status, errorBody: errBody, reason };
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("text/event-stream") && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let content = "";
      let reasoning = "";
      let finishReason: string | null = null;
      let firstChunkMs = 0;
      let streamError: string | null = null;
      let streamDone = false;
      while (!streamDone) {
        const { done: readDone, value } = await reader.read();
        if (readDone) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const dataPayload = trimmed.slice(5).trim();
          if (dataPayload === "[DONE]") {
            streamDone = true;
            break;
          }
          if (!dataPayload) continue;
          let chunk: {
            error?: { message?: string } | string;
            choices?: {
              finish_reason?: string | null;
              delta?: {
                content?: string | null;
                reasoning_content?: string | null;
                reasoning?: string | null;
              };
            }[];
          };
          try {
            chunk = JSON.parse(dataPayload);
          } catch {
            continue;
          }
          if (chunk?.error) {
            const errMsg =
              typeof chunk.error === "string"
                ? chunk.error
                : (chunk.error.message ?? JSON.stringify(chunk.error));
            streamError = redactSecrets(errMsg, [opts.apiKey]).slice(0, 200);
            streamDone = true;
            break;
          }
          const choice = chunk?.choices?.[0];
          if (!choice) continue;
          if (typeof choice.finish_reason === "string") {
            finishReason = choice.finish_reason;
          }
          const delta = choice.delta ?? {};
          if (typeof delta.content === "string" && delta.content) {
            if (!firstChunkMs) firstChunkMs = Date.now() - t0;
            content += delta.content;
          }
          if (typeof delta.reasoning_content === "string") {
            reasoning += delta.reasoning_content;
          } else if (typeof delta.reasoning === "string") {
            reasoning += delta.reasoning;
          }
        }
      }
      clearTimeout(timer);
      if (streamError) {
        return { ok: false, reason: `Stream error: ${streamError}` };
      }
      return {
        ok: true,
        rawText: content.trim() || reasoning.trim(),
        blockReason: null,
        finishReason,
        firstChunkMs: firstChunkMs || Date.now() - t0,
      };
    }

    // Non-streaming fallback for gateways that ignore `stream: true`.
    const payload = (await res.json()) as {
      choices?: {
        finish_reason?: string;
        message?: {
          content?: string | { type?: string; text?: string }[] | null;
          reasoning_content?: string | null;
          reasoning?: string | null;
        };
      }[];
    };
    clearTimeout(timer);
    const choice = payload.choices?.[0];
    const content = choice?.message?.content;
    let rawText = "";
    if (typeof content === "string") {
      rawText = content;
    } else if (Array.isArray(content)) {
      rawText = content
        .map((p) => (typeof p?.text === "string" ? p.text : ""))
        .join("");
    }
    if (!rawText.trim()) {
      const rc = choice?.message?.reasoning_content ?? choice?.message?.reasoning;
      if (typeof rc === "string") rawText = rc;
    }
    return {
      ok: true,
      rawText: rawText.trim(),
      blockReason: null,
      finishReason: choice?.finish_reason ?? null,
      firstChunkMs: Date.now() - t0,
    };
  } catch (err) {
    clearTimeout(timer);
    const msg = controller.signal.aborted
      ? `Timeout(${opts.timeoutMs}ms)`
      : redactSecrets(err, [opts.apiKey]);
    return { ok: false, reason: msg };
  }
}

export type AiCallMode = "sculpt" | "critic" | "director";

export interface AiAttemptRecord {
  model: string;
  ok: boolean;
  ms: number;
  firstChunkMs?: number;
  reason?: string;
}

/**
 * Legacy env compatibility: HYDROGEN_MODEL(S) are treated as extra model ids
 * appended to the cascade. There is no hardcoded probe list — model ids
 * come from env configuration and the gateway's live `/models` catalog.
 */
export const DEFAULT_HYDROGEN_MODELS: readonly string[] = [];

/** Primary model for sculpt/critic/director calls (overridable via ARGON_MODEL env). */
export const DEFAULT_ARGON_MODELS = ["coder"] as const;

/** Last-resort model ids tried after configured + discovered models. */
export const DEFAULT_GEMINI_SAFETY_NET_MODELS = ["vibe", "gpt-4o-mini"] as const;

const MODEL_ID_RE = /^[a-zA-Z0-9._-]+$/;
const HYDROGEN_MODEL_RE = /^(?:hydrogen|gemini-[0-9.]+-hydrogen)(?:$|[-_.])/i;

/** @deprecated Legacy compatibility shim (no internal callers remain). */
export function isHydrogenModel(model: string): boolean {
  const clean = String(model ?? "").trim().replace(/^models\//, "");
  return HYDROGEN_MODEL_RE.test(clean);
}

interface ModelHealthEntry {
  cooldownUntil: number;
  hardUnavailable: boolean;
  consecutiveFailures: number;
  lastReason: string;
}

// Bounded primitive-only per-isolate circuit-breaker health map (never stores secrets or I/O handles)
const modelHealthMap = new Map<string, ModelHealthEntry>();
const MAX_HEALTH_ENTRIES = 128;

interface DiscoveredModelsCache {
  keyHash: string;
  models: string[];
  allModels: Set<string>;
  fetchedAt: number;
}
let discoveredModelsCache: DiscoveredModelsCache | null = null;
const DISCOVERY_CACHE_TTL_MS = 5 * 60_000;

function fingerprintApiKey(apiKey: string): string {
  return nodeCrypto.createHash("sha256").update(apiKey || "").digest("hex").slice(0, 16);
}

export function resetModelHealthForTesting(): void {
  modelHealthMap.clear();
  discoveredModelsCache = null;
}

function recordModelSuccess(model: string): void {
  modelHealthMap.delete(model);
}

function recordModelFailure(model: string, httpStatus: number | undefined, reason: string): void {
  const now = Date.now();
  if (modelHealthMap.size >= MAX_HEALTH_ENTRIES && !modelHealthMap.has(model)) {
    for (const [k, v] of modelHealthMap.entries()) {
      if (v.cooldownUntil <= now) modelHealthMap.delete(k);
    }
    if (modelHealthMap.size >= MAX_HEALTH_ENTRIES) {
      const oldestKey = modelHealthMap.keys().next().value;
      if (oldestKey) modelHealthMap.delete(oldestKey);
    }
  }

  const prev = modelHealthMap.get(model);
  const consecutiveFailures = (prev?.consecutiveFailures ?? 0) + 1;
  const isNotFoundOrDenied =
    httpStatus === 404 ||
    httpStatus === 403 ||
    /model not found|not_found|permission_denied|not supported for generatecontent/i.test(reason);
  const isOverloadedOrTimeout =
    httpStatus === 429 ||
    httpStatus === 503 ||
    httpStatus === 529 ||
    /FirstByteTimeout|RESOURCE_EXHAUSTED|UNAVAILABLE|high demand|overloaded/i.test(reason);

  let cooldownMs = 8_000;
  if (isNotFoundOrDenied) {
    cooldownMs = 10 * 60_000;
  } else if (isOverloadedOrTimeout) {
    cooldownMs = Math.min(60_000, 20_000 * Math.min(3, consecutiveFailures));
  } else if (httpStatus && httpStatus >= 500) {
    cooldownMs = 14_000;
  }

  modelHealthMap.set(model, {
    cooldownUntil: now + cooldownMs,
    hardUnavailable: isNotFoundOrDenied,
    consecutiveFailures,
    lastReason: reason.slice(0, 120),
  });
}

function orderTierByHealth(models: readonly string[], now: number): string[] {
  const healthy: string[] = [];
  const softCooled: string[] = [];
  const hardCooled: string[] = [];

  for (const m of models) {
    const h = modelHealthMap.get(m);
    if (!h || h.cooldownUntil <= now) {
      healthy.push(m);
    } else if (h.hardUnavailable) {
      hardCooled.push(m);
    } else {
      softCooled.push(m);
    }
  }

  // Always try healthy endpoints first, then soft-cooled (503/429/timeout) endpoints, and only
  // re-probe hard-404 endpoints if no healthy or soft-cooled endpoints exist in the tier.
  if (healthy.length > 0 || softCooled.length > 0) {
    return [...healthy, ...softCooled];
  }
  return [...hardCooled];
}

export function parseModelList(raw?: string | readonly string[] | null): string[] {
  if (!raw) return [];
  const items = typeof raw === "string" ? raw.split(",") : raw;
  const out: string[] = [];
  for (const item of items) {
    const clean = String(item ?? "").trim().replace(/^models\//, "");
    if (clean && MODEL_ID_RE.test(clean)) {
      out.push(clean);
    }
  }
  return out;
}

export interface DiscoveredModelCatalog {
  models: string[];
  allModels: Set<string>;
}

/**
 * Discover models from the OpenAI-compatible gateway's `GET /models`.
 * Cached for 5 minutes per (apiKey, baseUrl). Failures return the last
 * cached catalog (or an empty one) — discovery must never break a build.
 */
export async function discoverOpenAiModels(
  apiKey: string,
  opts?: { baseUrl?: string; forceRefresh?: boolean },
): Promise<DiscoveredModelCatalog> {
  const baseUrl = resolveOpenAiBaseUrl(opts?.baseUrl);
  const keyHash = fingerprintApiKey(`${apiKey}|${baseUrl}`);
  const now = Date.now();
  const cached = discoveredModelsCache;
  if (
    !opts?.forceRefresh &&
    cached &&
    cached.keyHash === keyHash &&
    now - cached.fetchedAt < DISCOVERY_CACHE_TTL_MS
  ) {
    return { models: cached.models, allModels: cached.allModels };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${baseUrl}/models`, {
      method: "GET",
      signal: controller.signal,
      headers: {
        authorization: `Bearer ${apiKey}`,
        "User-Agent": "bloxisland/1.0",
      },
    });
    clearTimeout(timer);
    if (!res.ok) {
      return cached
        ? { models: cached.models, allModels: cached.allModels }
        : { models: [], allModels: new Set() };
    }
    const payload = (await res.json()) as { data?: { id?: string }[] };
    const ids: string[] = [];
    for (const entry of payload?.data ?? []) {
      const id = String(entry?.id ?? "").trim().replace(/^models\//, "");
      if (id && MODEL_ID_RE.test(id) && !ids.includes(id)) ids.push(id);
    }
    if (ids.length > 0) {
      discoveredModelsCache = {
        keyHash,
        models: ids,
        allModels: new Set(ids),
        fetchedAt: now,
      };
      return { models: ids, allModels: new Set(ids) };
    }
    return cached
      ? { models: cached.models, allModels: cached.allModels }
      : { models: [], allModels: new Set() };
  } catch {
    clearTimeout(timer);
    return cached
      ? { models: cached.models, allModels: cached.allModels }
      : { models: [], allModels: new Set() };
  }
}

/** @deprecated Legacy alias kept for compatibility; returns all discovered model ids. */
export async function discoverHydrogenModelsFromApi(
  apiKey: string,
  opts?: { baseUrl?: string; forceRefresh?: boolean },
): Promise<string[]> {
  const catalog = await discoverOpenAiModels(apiKey, opts);
  return catalog.models;
}

export function buildModelCascade(opts?: {
  mode?: AiCallMode;
  hydrogenModel?: string;
  hydrogenModels?: string | readonly string[];
  primaryModel?: string;
  fallbackModel?: string;
  overrideModels?: readonly string[];
}): string[] {
  if (opts?.overrideModels && opts.overrideModels.length > 0) {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of opts.overrideModels) {
      const m = String(raw ?? "").trim().replace(/^models\//, "");
      if (m && MODEL_ID_RE.test(m) && !seen.has(m)) {
        seen.add(m);
        out.push(m);
      }
    }
    return out;
  }

  const legacyExtras = parseModelList(opts?.hydrogenModels);
  const discovered = discoveredModelsCache?.models ?? [];

  // OpenAI-compatible cascade: configured primary, then fallback, then any
  // legacy extra ids (HYDROGEN_MODEL(S) env), then gateway-discovered
  // models from the live /models catalog, then hardcoded last resorts.
  // Health-based reordering happens in callAiWithFallbacks.
  const rawOrder: string[] = [
    opts?.primaryModel?.trim() || DEFAULT_ARGON_MODELS[0],
    opts?.fallbackModel?.trim() || DEFAULT_GEMINI_SAFETY_NET_MODELS[0],
    ...(opts?.hydrogenModel?.trim() ? [opts.hydrogenModel.trim()] : []),
    ...legacyExtras,
    ...discovered,
    ...DEFAULT_ARGON_MODELS.slice(1),
    ...DEFAULT_GEMINI_SAFETY_NET_MODELS,
  ];

  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const raw of rawOrder) {
    const clean = raw.replace(/^models\//, "").trim();
    if (!clean || !MODEL_ID_RE.test(clean) || seen.has(clean)) continue;
    seen.add(clean);
    deduped.push(clean);
  }
  return deduped;
}

/**
 * String-aware JSON sanitizer for 3D voxel blueprints:
 *  - Escapes raw literal newlines/tabs/control chars inside JSON strings
 *  - Strips `//` and `/* ... *\/` comments outside strings
 *  - Strips unary `+` on numeric coordinates (`"x0": +4`, `[+2, 7, 9]`)
 *  - Replaces bare `NaN` / `Infinity` literals outside strings with `0`
 *  - Removes trailing commas before `}` or `]`
 */
function repairJsonCandidate(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  const len = input.length;

  for (let i = 0; i < len; i++) {
    const ch = input[i];

    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        out += ch;
        inString = false;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        if (ch === "\n") out += "\\n";
        else if (ch === "\r") out += "\\r";
        else if (ch === "\t") out += "\\t";
        else out += `\\u${code.toString(16).padStart(4, "0")}`;
        continue;
      }
      out += ch;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    // Strip single-line // comments outside strings
    if (ch === "/" && input[i + 1] === "/") {
      i += 2;
      while (i < len && input[i] !== "\n") i++;
      if (i < len) out += "\n";
      continue;
    }

    // Strip /* ... */ block comments outside strings
    if (ch === "/" && input[i + 1] === "*") {
      i += 2;
      while (i < len && !(input[i] === "*" && input[i + 1] === "/")) i++;
      i += 1;
      continue;
    }

    // Strip unary '+' before digits in coordinate values (e.g. `: +4` or `[+2,`)
    if (ch === "+" && i + 1 < len && input[i + 1] >= "0" && input[i + 1] <= "9") {
      const prevNonWs = out.trimEnd().slice(-1);
      if (prevNonWs === ":" || prevNonWs === "[" || prevNonWs === ",") {
        continue;
      }
    }

    out += ch;
  }

  return out
    .replace(/\b(?:-?Infinity|NaN)\b/g, "0")
    .replace(/,\s*([}\]])/g, "$1");
}

function extractBalancedObjectSlices(text: string): string[] {
  const slices: string[] = [];
  const len = text.length;

  for (let start = 0; start < len; start++) {
    if (text[start] !== "{") continue;
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = start; i < len; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          slices.push(text.slice(start, i + 1));
          start = i;
          break;
        }
      }
    }
  }

  slices.sort((a, b) => b.length - a.length);
  return slices;
}

export function extractJsonObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  const text = String(raw ?? "").trim();
  const stripped = text.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
  const firstStart = stripped.indexOf("{");
  const lastEnd = stripped.lastIndexOf("}");
  if (firstStart === -1 || lastEnd <= firstStart) {
    throw new Error("Model response did not contain a JSON object");
  }

  const candidates: string[] = [stripped.slice(firstStart, lastEnd + 1)];
  for (const balanced of extractBalancedObjectSlices(stripped)) {
    if (!candidates.includes(balanced)) {
      candidates.push(balanced);
    }
  }

  let lastErr: unknown = null;
  for (const slice of candidates) {
    try {
      const parsed = JSON.parse(slice);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch (err) {
      lastErr = err;
    }

    try {
      const repaired = repairJsonCandidate(slice);
      const parsed = JSON.parse(repaired);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("Failed to parse JSON object from response");
}

interface StreamTimeouts {
  firstChunkTimeoutMs: number;
  idleChunkTimeoutMs: number;
  totalTimeoutMs: number;
}

function getModelStreamTimeouts(_model: string, mode: AiCallMode): StreamTimeouts {
  // Non-streaming chat completions only use totalTimeoutMs as the abort bound.
  const totalTimeoutMs =
    mode === "critic" ? 60_000 : mode === "director" ? 90_000 : 120_000;
  return {
    firstChunkTimeoutMs: totalTimeoutMs,
    idleChunkTimeoutMs: totalTimeoutMs,
    totalTimeoutMs,
  };
}

type SingleAttemptOutcome =
  | {
      ok: true;
      rawText: string;
      blockReason: string | null;
      finishReason: string | null;
      firstChunkMs: number;
    }
  | {
      ok: false;
      httpStatus?: number;
      errorBody?: string;
      transportDropped?: boolean;
      reason: string;
    };

async function runResilientModelAttempt(opts: {
  model: string;
  mode: AiCallMode;
  apiKey: string;
  baseUrl?: string;
  systemPrompt: string;
  userParts: Record<string, unknown>[];
  temperature: number;
  requestedMaxOutputTokens: number;
  requestedThinkingBudget: number;
  timeouts: StreamTimeouts;
  priorTransportDrops: number;
}): Promise<SingleAttemptOutcome> {
  // thinkingBudget has no OpenAI-compatible equivalent; accept and ignore it
  // (reasoning-capable gateway models decide their own thinking internally).
  void opts.requestedThinkingBudget;
  void opts.priorTransportDrops;

  let maxOutputTokens = Math.max(
    opts.requestedMaxOutputTokens,
    opts.mode === "sculpt" ? 32_768 : 16_384,
  );
  let temperature: number | undefined = opts.temperature;
  let attemptParts = opts.userParts;
  let strippedImages = false;

  let res = await callOpenAiChatCompletion({
    apiKey: opts.apiKey,
    baseUrl: opts.baseUrl,
    model: opts.model,
    systemPrompt: opts.systemPrompt,
    userParts: attemptParts,
    temperature,
    maxTokens: maxOutputTokens,
    timeoutMs: opts.timeouts.totalTimeoutMs,
  });

  // Self-healing HTTP 400 compatibility retries on the SAME model:
  // drop temperature / halve max_tokens / strip images when the gateway
  // rejects those parameters (common across OpenAI-compatible providers).
  for (
    let compatPass = 0;
    compatPass < 3 && !res.ok && res.httpStatus === 400 && res.errorBody;
    compatPass++
  ) {
    const body = res.errorBody;
    let adjusted = false;
    if (temperature !== undefined && /temperature|sampling/i.test(body)) {
      temperature = undefined;
      adjusted = true;
    } else if (
      maxOutputTokens > 8_192 &&
      /max_tokens|max_output_tokens|token.*limit|context.*length|too many tokens|invalid.*max/i.test(body)
    ) {
      maxOutputTokens = Math.max(4_096, Math.floor(maxOutputTokens / 2));
      adjusted = true;
    } else if (
      !strippedImages &&
      /image|vision|multimodal|inlineData|image_url/i.test(body) &&
      attemptParts.some((p) => typeof p.inlineData === "object" && p.inlineData !== null)
    ) {
      attemptParts = attemptParts.filter((p) => p.inlineData === undefined);
      strippedImages = true;
      adjusted = true;
    }
    if (!adjusted) break;
    res = await callOpenAiChatCompletion({
      apiKey: opts.apiKey,
      baseUrl: opts.baseUrl,
      model: opts.model,
      systemPrompt: opts.systemPrompt,
      userParts: attemptParts,
      temperature,
      maxTokens: maxOutputTokens,
      timeoutMs: opts.timeouts.totalTimeoutMs,
    });
  }

  // Output truncated by the gateway token cap: retry once with more headroom.
  if (
    res.ok &&
    res.finishReason === "length" &&
    maxOutputTokens < 65_536
  ) {
    res = await callOpenAiChatCompletion({
      apiKey: opts.apiKey,
      baseUrl: opts.baseUrl,
      model: opts.model,
      systemPrompt: opts.systemPrompt,
      userParts: attemptParts,
      temperature,
      maxTokens: 65_536,
      timeoutMs: opts.timeouts.totalTimeoutMs,
    });
  }

  return res;
}

export async function callAiWithFallbacks(opts: {
  apiKey: string;
  baseUrl?: string;
  mode?: AiCallMode;
  hydrogenModel?: string;
  hydrogenModels?: string | readonly string[];
  primaryModel?: string;
  fallbackModel?: string;
  overrideModels?: readonly string[];
  systemPrompt: string;
  userText: string;
  imageBase64?: string;
  imageMimeType?: string;
  extraImages?: { mimeType: string; data: string }[];
  temperature?: number;
  thinkingBudget?: number;
  maxOutputTokens?: number;
  maxCascadeMs?: number;
  validateJson?: (json: Record<string, unknown>) => string | null;
}): Promise<{
  json: Record<string, unknown>;
  modelUsed: string;
  attempts: AiAttemptRecord[];
}> {
  const mode: AiCallMode = opts.mode ?? "sculpt";
  const baseUrl = resolveOpenAiBaseUrl(opts.baseUrl);
  // Pre-warm the gateway model catalog once per 5 min so configured ids that
  // the gateway does not serve deprioritize instead of wasting 404 probes.
  if (!opts.overrideModels || opts.overrideModels.length === 0) {
    await discoverOpenAiModels(opts.apiKey, { baseUrl });
  }
  const sameKeyCache =
    discoveredModelsCache &&
    discoveredModelsCache.keyHash === fingerprintApiKey(`${opts.apiKey}|${baseUrl}`)
      ? discoveredModelsCache
      : null;
  const catalogSet = sameKeyCache?.allModels ?? new Set<string>();

  const baseCascade = buildModelCascade({
    mode,
    hydrogenModel: opts.hydrogenModel,
    hydrogenModels: opts.hydrogenModels,
    primaryModel: opts.primaryModel,
    fallbackModel: opts.fallbackModel,
    overrideModels: opts.overrideModels,
  });

  // Order: healthy models first (health circuit-breaker), and models the
  // gateway catalog actually lists ahead of unlisted configured ids.
  const now = Date.now();
  let models: string[];
  if (opts.overrideModels && opts.overrideModels.length > 0) {
    models = [...baseCascade];
  } else {
    const ordered = orderTierByHealth(baseCascade, now);
    models =
      catalogSet.size > 0
        ? [
            ...ordered.filter((m) => catalogSet.has(m)),
            ...ordered.filter((m) => !catalogSet.has(m)),
          ]
        : ordered;
  }

  const userParts: Record<string, unknown>[] = [];
  if (opts.imageBase64 && opts.imageMimeType) {
    userParts.push({
      inlineData: {
        mimeType: opts.imageMimeType,
        data: opts.imageBase64,
      },
    });
  }
  if (Array.isArray(opts.extraImages)) {
    for (const img of opts.extraImages) {
      if (img?.data && img?.mimeType) {
        userParts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data,
          },
        });
      }
    }
  }
  userParts.push({ text: opts.userText });

  const cascadeStart = Date.now();
  const maxCascadeMs =
    opts.maxCascadeMs ??
    (mode === "critic" ? 55_000 : mode === "director" ? 75_000 : 145_000);

  const attempts: AiAttemptRecord[] = [];
  const attemptedSet = new Set<string>();
  let priorTransportDrops = 0;

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    if (attemptedSet.has(model)) continue;

    const elapsedTotal = Date.now() - cascadeStart;
    if (idx > 0 && elapsedTotal >= maxCascadeMs) {
      break;
    }

    attemptedSet.add(model);
    const attemptStart = Date.now();
    const timeouts = getModelStreamTimeouts(model, mode);
    const desiredThinking = opts.thinkingBudget ?? (mode === "critic" ? 512 : 1024);

    const res = await runResilientModelAttempt({
      model,
      mode,
      apiKey: opts.apiKey,
      baseUrl,
      systemPrompt: opts.systemPrompt,
      userParts,
      temperature: opts.temperature ?? 0.42,
      requestedMaxOutputTokens: opts.maxOutputTokens ?? 12_288,
      requestedThinkingBudget: desiredThinking,
      timeouts,
      priorTransportDrops,
    });

    const attemptMs = Math.max(1, Date.now() - attemptStart);

    if (!res.ok) {
      if (res.transportDropped) priorTransportDrops++;
      recordModelFailure(model, res.httpStatus, res.reason);
      attempts.push({
        model,
        ok: false,
        ms: attemptMs,
        reason: res.reason,
      });

      // If the API key itself is rejected (401 / invalid key), abort the
      // cascade immediately instead of probing every remaining model.
      if (
        res.httpStatus === 401 ||
        (res.reason &&
          /API_KEY_INVALID|API key not valid|incorrect api key|invalid api key|unauthorized/i.test(
            res.reason,
          ))
      ) {
        break;
      }

      // Short jittered pause on 429 / 503 spikes to desynchronize burst retries
      if (
        (res.httpStatus === 429 || res.httpStatus === 503) &&
        Date.now() - cascadeStart + 450 < maxCascadeMs
      ) {
        const jitterMs = 160 + Math.floor(Math.random() * 200);
        await new Promise((r) => setTimeout(r, jitterMs));
      }
      continue;
    }

    try {
      const json = extractJsonObject(res.rawText);

      if (opts.validateJson) {
        let validationErr: string | null = null;
        try {
          validationErr = opts.validateJson(json);
        } catch (vErr) {
          validationErr = redactSecrets(vErr, [opts.apiKey]).slice(0, 90);
        }
        if (validationErr) {
          const reason = `Blueprint validation failed: ${validationErr}`;
          recordModelFailure(model, undefined, reason);
          attempts.push({
            model,
            ok: false,
            ms: attemptMs,
            firstChunkMs: res.firstChunkMs,
            reason,
          });
          continue;
        }
      }

      recordModelSuccess(model);
      attempts.push({
        model,
        ok: true,
        ms: attemptMs,
        firstChunkMs: res.firstChunkMs,
      });

      if (attempts.length > 1) {
        const failedSummary = attempts
          .slice(0, -1)
          .map((a) => `${a.model}(${a.reason ?? "err"},${a.ms}ms)`)
          .join(" -> ");
        safeLogWarn(
          "model_fallback",
          `[${mode}] Rescued by ${model} (${attemptMs}ms) after: ${failedSummary}`,
          [opts.apiKey],
        );
      }

      return { json, modelUsed: model, attempts };
    } catch (parseErr) {
      const parseReason = `JSON parse error (${res.finishReason ?? "incomplete_stream"}): ${redactSecrets(parseErr, [opts.apiKey]).slice(0, 90)}`;
      if (!res.finishReason) priorTransportDrops++;
      recordModelFailure(model, undefined, parseReason);
      attempts.push({
        model,
        ok: false,
        ms: attemptMs,
        firstChunkMs: res.firstChunkMs,
        reason: parseReason,
      });
    }
  }

  const trace = attempts
    .map((a) => `${a.model}: ${a.reason ?? "failed"} (${a.ms}ms)`)
    .join(" | ");
  throw new Error(
    redactSecrets(
      `All ${attempts.length}/${models.length} cascade models failed [${mode}]: ${trace}`,
      [opts.apiKey],
    ),
  );
}
