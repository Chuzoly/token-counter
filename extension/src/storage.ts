import { DEFAULT_THRESHOLD_SETTINGS, normalizeThresholdSettings, normalizeUsageStore, recordUsageEvent, type ThresholdSettings, type UsageEventInput, type UsageStore } from "@token-counter/core/usage";
import { DEFAULT_RATING_STATE, RATING_STORAGE_KEY, applyRatingAction, normalizeRatingState, recordMeaningfulUse, type RatingPromptAction, type RatingPromptState } from "@token-counter/core/rating";
import {
  AUTH_STORAGE_KEY,
  PREFS_STORAGE_KEY,
  normalizeAuthSession,
  normalizePreferences,
  type AuthSession,
  type Preferences,
} from "@token-counter/core/money";
import type { PriceOverrides, Provider, RemotePricingPayload } from "@token-counter/core/pricing";
import { VERIFIED_ON, applyRemotePricing, listModels, modelsFor, validateRemotePricing } from "@token-counter/core/pricing";
import {
  TRIM_QUOTA_STORAGE_KEY,
  normalizeTrimQuota,
  type TrimQuotaState,
} from "@token-counter/core/quota";
import { SITES, type SiteId } from "./sites";

export const SETTINGS_KEY = "settings";
export const AI_KEY = "aiSettings";
export const AUTH_KEY = AUTH_STORAGE_KEY;
export const PENDING_SAVINGS_KEY = "pendingSavings";
export const REMOTE_PRICING_KEY = "remotePricingCache";
export const REMOTE_PRICING_TTL_MS = 12 * 60 * 60 * 1000;

export interface RemotePricingCache {
  payload: RemotePricingPayload;
  fetchedAt: number;
}

export interface PendingSavings {
  tokensSaved: number;
  usdSaved: number;
  trimsCount: number;
}

export interface Settings {
  enabled: Record<SiteId, boolean>;
  defaultModel: Record<SiteId, string>;
  overrides: PriceOverrides;
}

export interface AiSettings {
  provider: Provider;
  model: string;
  apiKey: string;
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: {
    chatgpt: true,
    claude: true,
    gemini: true,
    grok: true,
    deepseek: true,
    perplexity: true,
    poe: true,
  },
  defaultModel: {
    chatgpt: "gpt-6.3-astra",
    claude: "claude-fable-5-2",
    gemini: "gemini-4-carbon",
    grok: "gpt-6.3-astra",
    deepseek: "gpt-6.3-astra",
    perplexity: "gpt-6.3-astra",
    poe: "gpt-6.3-astra",
  },
  overrides: {},
};

export const DEFAULT_AI: AiSettings = {
  provider: "openai",
  model: "gpt-6-luna",
  apiKey: "",
};

export const API_ORIGINS: Record<Provider, string> = {
  openai: "https://api.openai.com/*",
  anthropic: "https://api.anthropic.com/*",
  google: "https://generativelanguage.googleapis.com/*",
};

function isSiteId(value: string): value is SiteId {
  return SITES.some((site) => site.id === value);
}

export function mergeSettings(value: unknown): Settings {
  const raw = (value ?? {}) as Partial<Settings>;
  const enabled = { ...DEFAULT_SETTINGS.enabled };
  const defaultModel = { ...DEFAULT_SETTINGS.defaultModel };
  for (const site of SITES) {
    const flag = raw.enabled?.[site.id];
    if (typeof flag === "boolean") enabled[site.id] = flag;
    const model = raw.defaultModel?.[site.id];
    if (typeof model === "string" && model) defaultModel[site.id] = model;
  }
  const overrides: PriceOverrides = {};
  if (raw.overrides && typeof raw.overrides === "object") {
    for (const [id, price] of Object.entries(raw.overrides)) {
      if (!price || typeof price !== "object") continue;
      overrides[id] = {
        inputPerMillion: typeof price.inputPerMillion === "number" ? price.inputPerMillion : undefined,
        outputPerMillion: typeof price.outputPerMillion === "number" ? price.outputPerMillion : undefined,
      };
    }
  }
  return { enabled, defaultModel, overrides };
}

export function modelsForSite(siteId: SiteId) {
  const site = SITES.find((item) => item.id === siteId);
  if (!site?.provider) return listModels();
  return modelsFor(site.provider);
}

export async function loadPreferences(): Promise<Preferences> {
  const stored = await chrome.storage.sync.get(PREFS_STORAGE_KEY);
  return normalizePreferences(stored[PREFS_STORAGE_KEY]);
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.sync.get(SETTINGS_KEY);
  return mergeSettings(stored[SETTINGS_KEY]);
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
}

export async function loadAiSettings(): Promise<AiSettings> {
  const stored = await chrome.storage.local.get(AI_KEY);
  const raw = (stored[AI_KEY] ?? {}) as Partial<AiSettings>;
  const provider = raw.provider === "anthropic" || raw.provider === "google" || raw.provider === "openai"
    ? raw.provider
    : DEFAULT_AI.provider;
  return {
    provider,
    model: typeof raw.model === "string" && raw.model ? raw.model : DEFAULT_AI.model,
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey : "",
  };
}

export async function saveAiSettings(settings: AiSettings): Promise<void> {
  await chrome.storage.local.set({ [AI_KEY]: settings });
}

export async function loadAuthSession(): Promise<AuthSession | null> {
  const stored = await chrome.storage.local.get(AUTH_KEY);
  return normalizeAuthSession(stored[AUTH_KEY]);
}

export async function saveAuthSession(session: AuthSession | null): Promise<void> {
  if (!session) {
    await chrome.storage.local.remove(AUTH_KEY);
    return;
  }
  await chrome.storage.local.set({ [AUTH_KEY]: { ...session, updatedAt: Date.now() } });
}

export async function loadPendingSavings(): Promise<PendingSavings> {
  const stored = await chrome.storage.local.get(PENDING_SAVINGS_KEY);
  const raw = (stored[PENDING_SAVINGS_KEY] ?? {}) as Partial<PendingSavings>;
  return {
    tokensSaved: typeof raw.tokensSaved === "number" && Number.isFinite(raw.tokensSaved) && raw.tokensSaved > 0 ? Math.round(raw.tokensSaved) : 0,
    usdSaved: typeof raw.usdSaved === "number" && Number.isFinite(raw.usdSaved) && raw.usdSaved > 0 ? raw.usdSaved : 0,
    trimsCount: typeof raw.trimsCount === "number" && Number.isFinite(raw.trimsCount) && raw.trimsCount > 0 ? Math.round(raw.trimsCount) : 0,
  };
}

export async function savePendingSavings(pending: PendingSavings): Promise<void> {
  if (pending.tokensSaved <= 0 && pending.usdSaved <= 0 && pending.trimsCount <= 0) {
    await chrome.storage.local.remove(PENDING_SAVINGS_KEY);
    return;
  }
  await chrome.storage.local.set({ [PENDING_SAVINGS_KEY]: pending });
}

export function siteList(): SiteId[] {
  return SITES.map((site) => site.id).filter(isSiteId);
}

export const TRIM_QUOTA_KEY = TRIM_QUOTA_STORAGE_KEY;

export async function loadTrimQuota(): Promise<TrimQuotaState> {
  const data = await chrome.storage.local.get(TRIM_QUOTA_KEY);
  return normalizeTrimQuota(data[TRIM_QUOTA_KEY]);
}

export async function saveTrimQuota(quota: TrimQuotaState): Promise<void> {
  await chrome.storage.local.set({ [TRIM_QUOTA_KEY]: normalizeTrimQuota(quota) });
}

export async function loadRemotePricingCache(): Promise<RemotePricingCache | null> {
  try {
    const stored = await chrome.storage.local.get(REMOTE_PRICING_KEY);
    const raw = stored[REMOTE_PRICING_KEY] as Partial<RemotePricingCache> | undefined;
    if (!raw || typeof raw.fetchedAt !== "number" || !Number.isFinite(raw.fetchedAt)) return null;
    const valid = validateRemotePricing(raw.payload);
    if (!valid) return null;
    return { payload: valid, fetchedAt: raw.fetchedAt };
  } catch {
    return null;
  }
}

export async function saveRemotePricingCache(payload: RemotePricingPayload): Promise<RemotePricingCache> {
  const entry: RemotePricingCache = { payload, fetchedAt: Date.now() };
  await chrome.storage.local.set({ [REMOTE_PRICING_KEY]: entry });
  return entry;
}

export async function initRemotePricing(): Promise<{ updatedAt: string; fetchedAt: number | null; isRemote: boolean }> {
  const cache = await loadRemotePricingCache();
  if (cache && applyRemotePricing(cache.payload)) {
    return { updatedAt: cache.payload.updatedAt, fetchedAt: cache.fetchedAt, isRemote: true };
  }
  return { updatedAt: VERIFIED_ON, fetchedAt: null, isRemote: false };
}

export const THRESHOLD_KEY = "tokenCounterThreshold";
export const USAGE_KEY = "tokenCounterUsage";

export async function loadThresholdSettings(): Promise<ThresholdSettings> {
  try {
    const data = await chrome.storage.local.get(THRESHOLD_KEY);
    return normalizeThresholdSettings(data[THRESHOLD_KEY]);
  } catch {
    return { ...DEFAULT_THRESHOLD_SETTINGS };
  }
}

export async function saveThresholdSettings(next: ThresholdSettings): Promise<ThresholdSettings> {
  const clean = normalizeThresholdSettings(next);
  await chrome.storage.local.set({ [THRESHOLD_KEY]: clean });
  return clean;
}

export async function loadUsageStore(): Promise<UsageStore> {
  try {
    const data = await chrome.storage.local.get(USAGE_KEY);
    return normalizeUsageStore(data[USAGE_KEY]);
  } catch {
    return { days: {} };
  }
}

export async function saveUsageStore(store: UsageStore): Promise<void> {
  await chrome.storage.local.set({ [USAGE_KEY]: store });
}

export async function recordLocalUsage(event: UsageEventInput): Promise<UsageStore> {
  const current = await loadUsageStore();
  const next = recordUsageEvent(current, event);
  await saveUsageStore(next);
  return next;
}

export { RATING_STORAGE_KEY };
export const LAST_CONTEXT_KEY = "tokenCounterLastContext";

export interface LastContextSnapshot {
  tokens: number;
  modelId: string;
  hostname: string;
  updatedAt: number;
}

export async function loadLastContext(): Promise<LastContextSnapshot | null> {
  try {
    const data = await chrome.storage.local.get(LAST_CONTEXT_KEY);
    const raw = data[LAST_CONTEXT_KEY];
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as Record<string, unknown>;
    if (typeof obj.tokens !== "number" || typeof obj.modelId !== "string") return null;
    return {
      tokens: Math.max(0, Math.round(obj.tokens)),
      modelId: obj.modelId,
      hostname: typeof obj.hostname === "string" ? obj.hostname : "",
      updatedAt: typeof obj.updatedAt === "number" ? obj.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

let lastSavedContext: LastContextSnapshot | null = null;

export async function saveLastContext(snapshot: LastContextSnapshot): Promise<void> {
  try {
    const prev = lastSavedContext;
    if (prev && prev.tokens === snapshot.tokens && prev.modelId === snapshot.modelId && prev.hostname === snapshot.hostname && snapshot.updatedAt - prev.updatedAt < 60_000) {
      return;
    }
    lastSavedContext = snapshot;
    await chrome.storage.local.set({ [LAST_CONTEXT_KEY]: snapshot });
  } catch {
    // ignore storage errors on restricted contexts
  }
}

export async function loadRatingState(): Promise<RatingPromptState> {
  try {
    const data = await chrome.storage.local.get(RATING_STORAGE_KEY);
    return normalizeRatingState(data[RATING_STORAGE_KEY]);
  } catch {
    return { ...DEFAULT_RATING_STATE };
  }
}

export async function saveRatingState(state: RatingPromptState): Promise<RatingPromptState> {
  const clean = normalizeRatingState(state);
  await chrome.storage.local.set({ [RATING_STORAGE_KEY]: clean });
  return clean;
}

let ratingQueue: Promise<unknown> = Promise.resolve();

function updateRatingState(
  update: (current: RatingPromptState) => RatingPromptState,
): Promise<RatingPromptState> {
  const run = async () => saveRatingState(update(await loadRatingState()));
  const next = ratingQueue.then(async () => {
    if (typeof navigator !== "undefined" && navigator.locks) {
      return await navigator.locks.request(RATING_STORAGE_KEY, run);
    }
    return await run();
  });
  ratingQueue = next.catch(() => undefined);
  return next;
}

export async function bumpRatingUses(delta = 1): Promise<RatingPromptState> {
  return updateRatingState((current) => recordMeaningfulUse(current, delta));
}

export async function handleRatingAction(action: RatingPromptAction): Promise<RatingPromptState> {
  return updateRatingState((current) => applyRatingAction(current, action));
}
