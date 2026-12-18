import type { CurrencyCode, Language } from "./money";
import { currencySpec } from "./money";
import type { ModelSpec } from "./pricing";

export function formatTokens(n: number): string {
  const value = Math.max(0, Math.round(n));
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatRate(perMillion: number): string {
  return `$${perMillion.toFixed(2)}`;
}

export function formatUsd(amount: number): string {
  return formatMoney(amount, "USD");
}

/** Convert a USD amount with the labeled reference rate and prefix the currency symbol.
 * Display is always 2 decimals for decimal currencies (USD, MYR, CNY, EUR, GBP, SGD)
 * and 0 decimals for JPY. Calculations stay at full precision; only display is rounded. */
export function formatMoney(usd: number, currency: CurrencyCode = "USD"): string {
  const spec = currencySpec(currency);
  const amount = (Number.isFinite(usd) ? usd : 0) * spec.perUsd;
  const abs = Math.abs(amount);
  const digits = currency === "JPY" ? 0 : 2;
  const text = abs.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const roundsToZero = Number(abs.toFixed(digits)) === 0;
  const sign = amount < 0 && !roundsToZero ? "-" : "";
  return `${sign}${spec.symbol}${text}`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "0%";
  return `${Math.round(value)}%`;
}

export function formatContext(model: ModelSpec, language: Language = "en"): string {
  if (!model.contextWindow) return "—";
  const text = formatTokens(model.contextWindow);
  if (!model.contextShared) return text;
  return language === "zh" ? `${text}（输入输出共用）` : `${text} (shared input + output)`;
}
