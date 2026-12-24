export const FREE_MONTHLY_TRIM_LIMIT = 6;
export const PRO_MONTHLY_USD = 2.99;
export const PRO_YEARLY_USD = 19.0;
export const PRICING_PAGE = "https://tokencounter.chuzoly.com/#pricing";
export const TRIM_QUOTA_STORAGE_KEY = "trimQuota";

export type PlanTier = "free" | "pro";

export interface TrimQuotaState {
  trimMonth: string;
  trimCount: number;
}

export interface QuotaStatus {
  plan: PlanTier;
  isPro: boolean;
  limit: number | null;
  used: number;
  remaining: number | null;
  allowed: boolean;
  trimMonth: string;
}

/** Calendar month key in UTC ("YYYY-MM") so monthly reset happens on the 1st consistently across web, worker, and extension. */
export function currentTrimMonth(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function normalizeTrimQuota(value: unknown, now: Date = new Date()): TrimQuotaState {
  const month = currentTrimMonth(now);
  if (!value || typeof value !== "object") {
    return { trimMonth: month, trimCount: 0 };
  }
  const raw = value as { trimMonth?: unknown; trimCount?: unknown };
  if (raw.trimMonth !== month) {
    return { trimMonth: month, trimCount: 0 };
  }
  const count = typeof raw.trimCount === "number" && Number.isFinite(raw.trimCount) && raw.trimCount > 0
    ? Math.floor(raw.trimCount)
    : 0;
  return { trimMonth: month, trimCount: count };
}

export function getQuotaStatus(plan: PlanTier, quota: TrimQuotaState | null | undefined, now: Date = new Date()): QuotaStatus {
  const normalized = normalizeTrimQuota(quota, now);
  const isPro = plan === "pro";
  if (isPro) {
    return {
      plan: "pro",
      isPro: true,
      limit: null,
      used: normalized.trimCount,
      remaining: null,
      allowed: true,
      trimMonth: normalized.trimMonth,
    };
  }
  const remaining = Math.max(0, FREE_MONTHLY_TRIM_LIMIT - normalized.trimCount);
  return {
    plan: "free",
    isPro: false,
    limit: FREE_MONTHLY_TRIM_LIMIT,
    used: normalized.trimCount,
    remaining,
    allowed: remaining > 0,
    trimMonth: normalized.trimMonth,
  };
}

export function consumeLocalQuota(
  plan: PlanTier,
  quota: TrimQuotaState | null | undefined,
  now: Date = new Date(),
): { allowed: boolean; next: TrimQuotaState; status: QuotaStatus } {
  const normalized = normalizeTrimQuota(quota, now);
  const current = getQuotaStatus(plan, normalized, now);
  if (!current.allowed) {
    return { allowed: false, next: normalized, status: current };
  }
  const next: TrimQuotaState = {
    trimMonth: normalized.trimMonth,
    trimCount: normalized.trimCount + 1,
  };
  return {
    allowed: true,
    next,
    status: getQuotaStatus(plan, next, now),
  };
}
