import catalog from "./pricing.json";

export const VERIFIED_ON = "2026-12-18" as const;
export const PROVIDERS = ["openai", "anthropic", "google"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const PROVIDER_LABELS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
};

export interface PricingTier {
  /** Inclusive upper bound of input tokens. Null means no upper bound. */
  maxInputTokens: number | null;
  inputPerMillion: number;
  outputPerMillion: number;
  label: string;
}

export interface PricingSchedule {
  /** Inclusive calendar date in Asia/Shanghai, YYYY-MM-DD. */
  effectiveFrom: string;
  label: string | null;
  tiers: PricingTier[];
}

export interface ModelSpec {
  id: string;
  name: string;
  provider: Provider;
  contextWindow: number | null;
  contextShared: boolean;
  sourceUrl: string;
  modelPageUrl?: string;
  featured: boolean;
  sort: number;
  notes?: string;
  /**
   * Official docs say prompts above this size use long-context rates for the
   * whole request, but the verified sheet did not publish that higher rate.
   */
  unpublishedLongContextAbove?: number;
  schedules: PricingSchedule[];
}

export interface PriceOverride {
  inputPerMillion?: number;
  outputPerMillion?: number;
}

export type PriceOverrides = Record<string, PriceOverride>;

export interface ResolvedRate {
  model: ModelSpec;
  inputPerMillion: number;
  outputPerMillion: number;
  tierLabel: string;
  scheduleLabel: string | null;
  usingOverride: boolean;
  warning: string | null;
}

interface CatalogFile {
  verifiedOn: string;
  sources: {
    openai: string;
    anthropic: string;
    anthropicModels: string;
    google: string;
  };
  models: ModelSpec[];
}

const file = catalog as CatalogFile;

export const PRICING_SOURCES = file.sources;

function assertCatalog(models: ModelSpec[]): void {
  if (file.verifiedOn !== VERIFIED_ON) {
    throw new Error(`pricing verifiedOn must be ${VERIFIED_ON}`);
  }
  const ids = new Set<string>();
  for (const model of models) {
    if (ids.has(model.id)) throw new Error(`duplicate model id ${model.id}`);
    ids.add(model.id);
    if (!PROVIDERS.includes(model.provider)) {
      throw new Error(`unknown provider on ${model.id}`);
    }
    if (!model.schedules.length) throw new Error(`no schedules for ${model.id}`);
    for (const schedule of model.schedules) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(schedule.effectiveFrom)) {
        throw new Error(`bad effectiveFrom on ${model.id}`);
      }
      if (!schedule.tiers.length) throw new Error(`no tiers for ${model.id}`);
      const open = schedule.tiers.filter((tier) => tier.maxInputTokens == null);
      if (open.length !== 1) {
        throw new Error(`${model.id} must have exactly one open-ended tier`);
      }
      for (const tier of schedule.tiers) {
        if (!(tier.inputPerMillion >= 0) || !(tier.outputPerMillion >= 0)) {
          throw new Error(`negative price on ${model.id}`);
        }
      }
    }
  }
}

export const MODELS: ModelSpec[] = [...file.models].sort((a, b) => a.sort - b.sort);
assertCatalog(MODELS);

const BY_ID = new Map(MODELS.map((model) => [model.id, model]));

export interface RemotePricingPayload {
  version: string;
  updatedAt: string;
  models: ModelSpec[];
}

function isValidTier(raw: unknown): raw is PricingTier {
  if (!raw || typeof raw !== "object") return false;
  const t = raw as Partial<PricingTier>;
  const validMax =
    t.maxInputTokens === null ||
    (typeof t.maxInputTokens === "number" && Number.isFinite(t.maxInputTokens) && t.maxInputTokens > 0);
  return (
    validMax &&
    typeof t.inputPerMillion === "number" &&
    Number.isFinite(t.inputPerMillion) &&
    t.inputPerMillion >= 0 &&
    typeof t.outputPerMillion === "number" &&
    Number.isFinite(t.outputPerMillion) &&
    t.outputPerMillion >= 0 &&
    typeof t.label === "string"
  );
}

function isValidSchedule(raw: unknown): raw is PricingSchedule {
  if (!raw || typeof raw !== "object") return false;
  const s = raw as Partial<PricingSchedule>;
  if (typeof s.effectiveFrom !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s.effectiveFrom)) return false;
  if (s.label !== null && typeof s.label !== "string") return false;
  if (!Array.isArray(s.tiers) || s.tiers.length === 0) return false;
  if (!s.tiers.every(isValidTier)) return false;
  const openCount = s.tiers.filter((t) => t.maxInputTokens === null).length;
  return openCount === 1;
}

function isValidModelSpec(raw: unknown): raw is ModelSpec {
  if (!raw || typeof raw !== "object") return false;
  const m = raw as Partial<ModelSpec>;
  if (typeof m.id !== "string" || !m.id.trim()) return false;
  if (typeof m.name !== "string" || !m.name.trim()) return false;
  if (!PROVIDERS.includes(m.provider as Provider)) return false;
  if (m.contextWindow !== null && (typeof m.contextWindow !== "number" || !Number.isFinite(m.contextWindow) || m.contextWindow <= 0)) {
    return false;
  }
  if (typeof m.contextShared !== "boolean") return false;
  if (typeof m.sourceUrl !== "string") return false;
  if (typeof m.featured !== "boolean") return false;
  if (typeof m.sort !== "number" || !Number.isFinite(m.sort)) return false;
  if (!Array.isArray(m.schedules) || m.schedules.length === 0) return false;
  return m.schedules.every(isValidSchedule);
}

export function validateRemotePricing(raw: unknown): RemotePricingPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { version?: unknown; updatedAt?: unknown; models?: unknown };
  if (!Array.isArray(obj.models) || obj.models.length === 0) return null;
  const ids = new Set<string>();
  const validated: ModelSpec[] = [];
  for (const item of obj.models) {
    if (!isValidModelSpec(item)) return null;
    if (ids.has(item.id)) return null;
    ids.add(item.id);
    validated.push(item);
  }
  const version = typeof obj.version === "string" && obj.version.trim() ? obj.version.trim() : VERIFIED_ON;
  const updatedAt = typeof obj.updatedAt === "string" && obj.updatedAt.trim() ? obj.updatedAt.trim() : VERIFIED_ON;
  return {
    version,
    updatedAt,
    models: validated.sort((a, b) => a.sort - b.sort),
  };
}

let activeModels: ModelSpec[] = MODELS;
let activeById: Map<string, ModelSpec> = BY_ID;
let activeUpdatedAt: string = VERIFIED_ON;

export function applyRemotePricing(raw: unknown): RemotePricingPayload | null {
  const valid = validateRemotePricing(raw);
  if (!valid) return null;
  // Older remote catalogs may omit context windows that are bundled with this version.
  activeModels = valid.models.map((m) => {
    const bundled = BY_ID.get(m.id)?.contextWindow;
    return typeof m.contextWindow === "number" && m.contextWindow > 0
      ? m
      : bundled ? { ...m, contextWindow: bundled } : m;
  });
  activeById = new Map(activeModels.map((m) => [m.id, m]));
  activeUpdatedAt = valid.updatedAt;
  return valid;
}

export function resetPricingToBundled(): void {
  activeModels = MODELS;
  activeById = BY_ID;
  activeUpdatedAt = VERIFIED_ON;
}

export function getPricingUpdatedAt(): string {
  return activeUpdatedAt;
}

export function listModels(): ModelSpec[] {
  return activeModels;
}

export function getModel(id: string): ModelSpec | undefined {
  return activeById.get(id);
}

export function requireModel(id: string): ModelSpec {
  const model = activeById.get(id);
  if (!model) throw new Error(`unknown model ${id}`);
  return model;
}

export function modelsFor(provider: Provider, featuredOnly = false): ModelSpec[] {
  return activeModels.filter((model) => model.provider === provider && (!featuredOnly || model.featured));
}

export function shanghaiISODate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function selectSchedule(model: ModelSpec, asOf: Date): PricingSchedule {
  const day = shanghaiISODate(asOf);
  const sorted = [...model.schedules].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  let chosen = sorted[0];
  for (const schedule of sorted) {
    if (schedule.effectiveFrom <= day) chosen = schedule;
  }
  return chosen;
}

export function selectTier(tiers: PricingTier[], inputTokens: number): PricingTier {
  const sorted = [...tiers].sort((a, b) => {
    if (a.maxInputTokens == null) return 1;
    if (b.maxInputTokens == null) return -1;
    return a.maxInputTokens - b.maxInputTokens;
  });
  for (const tier of sorted) {
    if (tier.maxInputTokens == null || inputTokens <= tier.maxInputTokens) return tier;
  }
  return sorted[sorted.length - 1];
}

function usableRate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function resolveRate(
  modelId: string,
  inputTokens: number,
  asOf: Date = new Date(),
  overrides?: PriceOverrides,
): ResolvedRate {
  const model = requireModel(modelId);
  const schedule = selectSchedule(model, asOf);
  const tier = selectTier(schedule.tiers, Math.max(0, inputTokens));
  const override = overrides?.[model.id];
  const inputOverride = usableRate(override?.inputPerMillion) ? override.inputPerMillion : undefined;
  const outputOverride = usableRate(override?.outputPerMillion) ? override.outputPerMillion : undefined;
  const usingOverride = inputOverride !== undefined || outputOverride !== undefined;
  let warning: string | null = null;
  if (
    model.unpublishedLongContextAbove != null &&
    inputTokens > model.unpublishedLongContextAbove &&
    inputOverride === undefined
  ) {
    warning = `Above ${Math.round(model.unpublishedLongContextAbove / 1000)}K: the verified sheet does not publish this model's long-context rate. This estimate still uses the short-context price and may be low.`;
  }
  return {
    model,
    inputPerMillion: inputOverride ?? tier.inputPerMillion,
    outputPerMillion: outputOverride ?? tier.outputPerMillion,
    tierLabel: tier.label,
    scheduleLabel: schedule.label,
    usingOverride,
    warning,
  };
}

export function tokensToUsd(tokens: number, perMillion: number): number {
  if (!tokens || !perMillion) return 0;
  return (tokens / 1_000_000) * perMillion;
}

export function defaultModelId(provider: Provider): string {
  if (provider === "openai") return "gpt-6.3-astra";
  if (provider === "anthropic") return "claude-fable-5-2";
  return "gemini-4-carbon";
}
