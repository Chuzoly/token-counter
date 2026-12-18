export const DEFAULT_THRESHOLD = 4000;
export const MIN_THRESHOLD = 100;
export const MAX_THRESHOLD = 1_000_000;
export const USAGE_RETENTION_DAYS = 90;

export interface ThresholdSettings {
  enabled: boolean;
  threshold: number;
}

export const DEFAULT_THRESHOLD_SETTINGS: ThresholdSettings = {
  enabled: true,
  threshold: DEFAULT_THRESHOLD,
};

export interface ThresholdAlertState {
  exceeded: boolean;
  severity: "none" | "warn" | "danger";
  threshold: number;
}

export interface ModelUsageBucket {
  prompts: number;
  tokens: number;
  usd: number;
}

export interface DailyUsageEntry {
  date: string; // YYYY-MM-DD (local date)
  prompts: number;
  tokens: number;
  usd: number;
  tokensSaved: number;
  byModel: Record<string, ModelUsageBucket>;
}

export interface UsageStore {
  days: Record<string, DailyUsageEntry>;
}

export interface UsageEventInput {
  date?: string;
  modelId: string;
  tokens: number;
  usd: number;
  tokensSaved?: number;
  prompts?: number;
}

export interface DailySummaryPoint {
  date: string;
  prompts: number;
  tokens: number;
  usd: number;
  tokensSaved: number;
}

export interface ModelUsageRow {
  modelId: string;
  prompts: number;
  tokens: number;
  usd: number;
}

export interface UsageSummary {
  days: number;
  totalPrompts: number;
  totalTokens: number;
  totalUsd: number;
  totalTokensSaved: number;
  daily: DailySummaryPoint[];
  byModel: ModelUsageRow[];
}

export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizeThresholdSettings(raw: unknown): ThresholdSettings {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<ThresholdSettings>;
  const enabled = typeof obj.enabled === "boolean" ? obj.enabled : DEFAULT_THRESHOLD_SETTINGS.enabled;
  const num = Number(obj.threshold);
  const threshold =
    Number.isFinite(num) && num >= MIN_THRESHOLD
      ? Math.min(MAX_THRESHOLD, Math.round(num))
      : DEFAULT_THRESHOLD;
  return { enabled, threshold };
}

export function checkThresholdAlert(tokens: number, settings: ThresholdSettings): ThresholdAlertState {
  const cleanTokens = Math.max(0, Math.round(Number(tokens) || 0));
  if (!settings.enabled || settings.threshold <= 0 || cleanTokens <= settings.threshold) {
    return { exceeded: false, severity: "none", threshold: settings.threshold };
  }
  const severity = cleanTokens >= settings.threshold * 1.5 ? "danger" : "warn";
  return { exceeded: true, severity, threshold: settings.threshold };
}

export function normalizeUsageStore(raw: unknown): UsageStore {
  const obj = (raw && typeof raw === "object" ? raw : {}) as { days?: unknown };
  const daysRaw = obj.days && typeof obj.days === "object" ? (obj.days as Record<string, unknown>) : {};
  const days: Record<string, DailyUsageEntry> = {};
  for (const [date, entry] of Object.entries(daysRaw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !entry || typeof entry !== "object") continue;
    const e = entry as Partial<DailyUsageEntry>;
    const byModel: Record<string, ModelUsageBucket> = {};
    if (e.byModel && typeof e.byModel === "object") {
      for (const [modelId, bucket] of Object.entries(e.byModel)) {
        if (!modelId || !bucket || typeof bucket !== "object") continue;
        byModel[modelId] = {
          prompts: Math.max(0, Math.round(Number(bucket.prompts) || 0)),
          tokens: Math.max(0, Math.round(Number(bucket.tokens) || 0)),
          usd: Math.max(0, Number(bucket.usd) || 0),
        };
      }
    }
    days[date] = {
      date,
      prompts: Math.max(0, Math.round(Number(e.prompts) || 0)),
      tokens: Math.max(0, Math.round(Number(e.tokens) || 0)),
      usd: Math.max(0, Number(e.usd) || 0),
      tokensSaved: Math.max(0, Math.round(Number(e.tokensSaved) || 0)),
      byModel,
    };
  }
  return { days };
}

export function recordUsageEvent(store: UsageStore, event: UsageEventInput, now: Date = new Date()): UsageStore {
  const date = event.date && /^\d{4}-\d{2}-\d{2}$/.test(event.date) ? event.date : localDateKey(now);
  const tokens = Math.max(0, Math.round(Number(event.tokens) || 0));
  const usd = Math.max(0, Number(event.usd) || 0);
  const tokensSaved = Math.max(0, Math.round(Number(event.tokensSaved) || 0));
  const prompts = Math.max(0, Math.round(Number(event.prompts ?? (tokens > 0 ? 1 : 0)) || 0));
  const modelId = (event.modelId || "unknown").trim() || "unknown";

  if (tokens === 0 && usd === 0 && tokensSaved === 0 && prompts === 0) {
    return store;
  }

  const nextDays: Record<string, DailyUsageEntry> = { ...store.days };
  const prev = nextDays[date] ?? {
    date,
    prompts: 0,
    tokens: 0,
    usd: 0,
    tokensSaved: 0,
    byModel: {},
  };
  const prevModel = prev.byModel[modelId] ?? { prompts: 0, tokens: 0, usd: 0 };
  const nextByModel: Record<string, ModelUsageBucket> = {
    ...prev.byModel,
    [modelId]: {
      prompts: prevModel.prompts + prompts,
      tokens: prevModel.tokens + tokens,
      usd: prevModel.usd + usd,
    },
  };
  nextDays[date] = {
    date,
    prompts: prev.prompts + prompts,
    tokens: prev.tokens + tokens,
    usd: prev.usd + usd,
    tokensSaved: prev.tokensSaved + tokensSaved,
    byModel: nextByModel,
  };

  // Prune entries older than USAGE_RETENTION_DAYS
  const cutoffDate = new Date(now);
  cutoffDate.setDate(cutoffDate.getDate() - USAGE_RETENTION_DAYS);
  const cutoffKey = localDateKey(cutoffDate);
  for (const key of Object.keys(nextDays)) {
    if (key < cutoffKey) delete nextDays[key];
  }

  return { days: nextDays };
}

export function summarizeUsage(store: UsageStore, daysCount: number, now: Date = new Date()): UsageSummary {
  const count = Math.max(1, Math.min(USAGE_RETENTION_DAYS, Math.round(daysCount)));
  const daily: DailySummaryPoint[] = [];
  const modelMap = new Map<string, ModelUsageRow>();
  let totalPrompts = 0;
  let totalTokens = 0;
  let totalUsd = 0;
  let totalTokensSaved = 0;

  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = localDateKey(d);
    const entry = store.days[key];
    const prompts = entry?.prompts ?? 0;
    const tokens = entry?.tokens ?? 0;
    const usd = entry?.usd ?? 0;
    const tokensSaved = entry?.tokensSaved ?? 0;
    daily.push({ date: key, prompts, tokens, usd, tokensSaved });
    totalPrompts += prompts;
    totalTokens += tokens;
    totalUsd += usd;
    totalTokensSaved += tokensSaved;

    if (entry?.byModel) {
      for (const [modelId, bucket] of Object.entries(entry.byModel)) {
        const cur = modelMap.get(modelId) ?? { modelId, prompts: 0, tokens: 0, usd: 0 };
        cur.prompts += bucket.prompts;
        cur.tokens += bucket.tokens;
        cur.usd += bucket.usd;
        modelMap.set(modelId, cur);
      }
    }
  }

  const byModel = Array.from(modelMap.values()).sort((a, b) => b.usd - a.usd || b.tokens - a.tokens);
  return {
    days: count,
    totalPrompts,
    totalTokens,
    totalUsd,
    totalTokensSaved,
    daily,
    byModel,
  };
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function formatUsageCsv(store: UsageStore, daysCount: number, now: Date = new Date()): string {
  const summary = summarizeUsage(store, daysCount, now);
  const lines = ["date,prompts,tokens,estimated_usd,tokens_saved,models"];
  for (const point of summary.daily) {
    const entry = store.days[point.date];
    const models = entry?.byModel
      ? Object.entries(entry.byModel)
          .sort((a, b) => b[1].tokens - a[1].tokens)
          .map(([id, b]) => `${id}:${b.tokens}`)
          .join(";")
      : "";
    lines.push(
      [
        point.date,
        String(point.prompts),
        String(point.tokens),
        point.usd.toFixed(6),
        String(point.tokensSaved),
        csvEscape(models),
      ].join(","),
    );
  }
  return lines.join("\n");
}
