export type Language = "en" | "zh";
export type CurrencyCode = "USD" | "MYR" | "CNY" | "EUR" | "GBP" | "SGD" | "JPY";

export interface Preferences {
  language: Language;
  currency: CurrencyCode;
}

export interface CurrencySpec {
  code: CurrencyCode;
  /** Prefix used on converted amounts. JPY uses JP¥ so it stays distinct from CNY ¥. */
  symbol: string;
  /** Units of this currency per 1 USD. */
  perUsd: number;
  switcherLabel: string;
}

/** Display-only reference rates. API prices stay in USD. */
export const REFERENCE_FX = {
  asOf: "2026-12-17",
  sourceName: "Frankfurter",
  sourceUrl: "https://www.frankfurter.app/",
} as const;

export const CURRENCIES: readonly CurrencySpec[] = [
  { code: "USD", symbol: "$", perUsd: 1, switcherLabel: "USD $" },
  { code: "MYR", symbol: "RM", perUsd: 4.1825, switcherLabel: "MYR RM" },
  { code: "CNY", symbol: "¥", perUsd: 6.7051, switcherLabel: "CNY ¥" },
  { code: "EUR", symbol: "€", perUsd: 0.93362, switcherLabel: "EUR €" },
  { code: "GBP", symbol: "£", perUsd: 0.78282, switcherLabel: "GBP £" },
  { code: "SGD", symbol: "S$", perUsd: 1.3017, switcherLabel: "SGD S$" },
  { code: "JPY", symbol: "JP¥", perUsd: 161.19, switcherLabel: "JPY ¥" },
];

export const DEFAULT_PREFERENCES: Preferences = { language: "en", currency: "USD" };

export const PREFS_LOCAL_KEY = "token-counter-preferences";
export const PREFS_STORAGE_KEY = "preferences";
export const PREFS_UPDATE_MESSAGE = "TOKEN_COUNTER_PREFS_UPDATE";
export const PREFS_SYNCED_MESSAGE = "TOKEN_COUNTER_PREFS_SYNCED";
export const PREFS_PAGE = "https://tokencounter.chuzoly.com/#preferences";

const CURRENCY_CODES = new Set<string>(CURRENCIES.map((item) => item.code));

export function currencySpec(code: CurrencyCode): CurrencySpec {
  return CURRENCIES.find((item) => item.code === code) ?? CURRENCIES[0];
}

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && CURRENCY_CODES.has(value);
}

export function normalizePreferences(value: unknown): Preferences {
  const raw = value && typeof value === "object" ? (value as { language?: unknown; currency?: unknown }) : {};
  return {
    language: raw.language === "zh" ? "zh" : "en",
    currency: isCurrencyCode(raw.currency) ? raw.currency : "USD",
  };
}

/** True only when both fields are explicit allowed values. */
export function isPreferencesPayload(value: unknown): value is Preferences {
  if (!value || typeof value !== "object") return false;
  const raw = value as { language?: unknown; currency?: unknown };
  return (raw.language === "en" || raw.language === "zh") && isCurrencyCode(raw.currency);
}

const LABELS: Record<string, string> = {
  标准: "Standard",
  促销: "Promo",
  文本: "Text",
  "提示词 ≤100K": "Prompt ≤100K",
  "提示词 >100K": "Prompt >100K",
  "促销价（2027-01-01 前）": "Promo price before 2027-01-01",
  "2027-01-01 起": "From 2027-01-01",
};

const NOTES: Record<string, string> = {
  "输入不超过 272,000 tokens 按短上下文计价；超过时整次请求改为 $16.00 / $60.00。":
    "Up to 272,000 input tokens uses the short-context price. Above that, the whole request switches to $16.00 / $60.00.",
  "短上下文标价。核实表未单列超过 272K 的长上下文单价。":
    "Short-context price. The verified sheet does not list a long-context rate above 272K.",
  "短上下文标价。核实表未单列超过 272K 的长上下文单价，也未列出上下文窗口。":
    "Short-context price. The verified sheet does not list a long-context rate above 272K, or a context window.",
  "核实表未列出上下文窗口。": "The verified sheet does not list a context window.",
  "Claude 4.7 及之后使用新分词器，同样文本大约多出 30% tokens。本地按估算计。":
    "Claude 4.7 and later use a newer tokenizer, about 30% more tokens for the same text. Counted here as an estimate.",
  "提示词不超过 100K tokens 为 $0.10 / $0.50；超过时整次请求改为 $0.50 / $2.50。":
    "Prompts up to 100K tokens are $0.10 / $0.50. Above that, the whole request switches to $0.50 / $2.50.",
  "2027-01-01（北京时间）起输入/输出由 $0.75 / $3.75 升至 $1.50 / $7.50。":
    "From 2027-01-01 (Asia/Shanghai), input/output rise from $0.75 / $3.75 to $1.50 / $7.50.",
  "输入不超过 200K tokens 为 $2.00 / $12.00；超过时整次请求改为 $4.00 / $18.00。":
    "Up to 200K input tokens is $2.00 / $12.00. Above that, the whole request switches to $4.00 / $18.00.",
  "2027-01-01（北京时间）起输入/输出由 $0.75 / $3.75 升至 $1.50 / $7.50。核实表未列出上下文窗口。":
    "From 2027-01-01 (Asia/Shanghai), input/output rise from $0.75 / $3.75 to $1.50 / $7.50. The verified sheet does not list a context window.",
  "官方表为文本价格。核实表未列出上下文窗口。":
    "Official table is the text price. The verified sheet does not list a context window.",
  "官方表为文本价格。": "Official table is the text price.",
};

export function localizeLabel(label: string | null | undefined, language: Language): string {
  if (!label) return "";
  if (language === "zh") return label;
  return LABELS[label] ?? label;
}

export function localizeNote(note: string | undefined, language: Language): string {
  if (!note) return "—";
  if (language === "zh") return note;
  return NOTES[note] ?? note;
}

export function localizeAccuracy(label: string, language: Language): string {
  if (language === "zh") return label;
  if (label === "精确") return "exact";
  if (label === "估算") return "estimate";
  return label;
}

export function localizeWarning(warning: string | null, language: Language): string | null {
  if (!warning) return null;
  if (language === "en") return warning;
  const thousands = warning.match(/(\d+)K/)?.[1] ?? "";
  return `超过 ${thousands}K：核实表未公布该模型的长上下文单价，当前仍按短上下文标价，实际费用可能更高`;
}

export const AUTH_LOCAL_KEY = "token-counter-auth";
export const AUTH_STORAGE_KEY = "authSession";
export const AUTH_UPDATE_MESSAGE = "TOKEN_COUNTER_AUTH_UPDATE";
export const AUTH_SYNCED_MESSAGE = "TOKEN_COUNTER_AUTH_SYNCED";
export const VERIFY_PAGE = "https://tokencounter.chuzoly.com/#verify";
export const API_ORIGIN = "https://tokencounter.chuzoly.com";

export interface SavingsSummary {
  monthKey: string;
  monthTokens: number;
  monthUsd: number;
  monthTrims: number;
  totalTokens: number;
  totalUsd: number;
  totalTrims: number;
}

export interface AuthSession {
  email: string;
  sessionToken: string;
  savings?: SavingsSummary;
  plan?: "free" | "pro";
  isPro?: boolean;
  proStatus?: string | null;
  proCurrentPeriodEnd?: string | null;
  trimLimit?: number | null;
  trimsUsed?: number;
  trimsRemaining?: number | null;
  trimMonth?: string;
  canManageBilling?: boolean;
  updatedAt?: number;
}

export function normalizeSavings(value: unknown): SavingsSummary | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  return {
    monthKey: typeof raw.monthKey === "string" ? raw.monthKey : "",
    monthTokens: Math.round(num(raw.monthTokens)),
    monthUsd: num(raw.monthUsd),
    monthTrims: Math.round(num(raw.monthTrims)),
    totalTokens: Math.round(num(raw.totalTokens)),
    totalUsd: num(raw.totalUsd),
    totalTrims: Math.round(num(raw.totalTrims)),
  };
}

export function normalizeAuthSession(value: unknown): AuthSession | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.email !== "string" || !raw.email.includes("@")) return null;
  if (typeof raw.sessionToken !== "string" || raw.sessionToken.length < 16) return null;
  const plan = raw.plan === "pro" || raw.isPro === true ? "pro" : "free";
  const isPro = plan === "pro";
  const trimsUsed = typeof raw.trimsUsed === "number" && Number.isFinite(raw.trimsUsed) && raw.trimsUsed >= 0
    ? Math.floor(raw.trimsUsed)
    : undefined;
  const trimLimit = isPro
    ? null
    : typeof raw.trimLimit === "number" && Number.isFinite(raw.trimLimit)
      ? Math.floor(raw.trimLimit)
      : 6;
  const trimsRemaining = isPro
    ? null
    : typeof raw.trimsRemaining === "number" && Number.isFinite(raw.trimsRemaining)
      ? Math.max(0, Math.floor(raw.trimsRemaining))
      : trimsUsed !== undefined && trimLimit !== null
        ? Math.max(0, trimLimit - trimsUsed)
        : undefined;
  return {
    email: raw.email.trim().toLowerCase(),
    sessionToken: raw.sessionToken.trim(),
    savings: normalizeSavings(raw.savings),
    plan,
    isPro,
    proStatus: typeof raw.proStatus === "string" ? raw.proStatus : null,
    proCurrentPeriodEnd: typeof raw.proCurrentPeriodEnd === "string" ? raw.proCurrentPeriodEnd : null,
    trimLimit,
    trimsUsed,
    trimsRemaining,
    trimMonth: typeof raw.trimMonth === "string" ? raw.trimMonth : undefined,
    canManageBilling: Boolean(raw.canManageBilling),
    updatedAt: typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : undefined,
  };
}
