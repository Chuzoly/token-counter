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
 * - Exact 0 displays 2 decimals ($0.00) or 0 decimals for JPY (JP¥0).
 * - Tiny non-zero decimal amounts (0 < abs < 0.01) display 4 decimals (e.g. $0.0004),
 *   or <$0.0001 when smaller than 0.0001, so short prompts never look stuck at $0.00.
 * - Amounts >= 0.01 display 2 decimals (0 decimals for JPY >= 1). */
export function formatMoney(usd: number, currency: CurrencyCode = "USD"): string {
  const spec = currencySpec(currency);
  const amount = (Number.isFinite(usd) ? usd : 0) * spec.perUsd;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";

  if (currency === "JPY") {
    if (abs === 0) return `${spec.symbol}0`;
    if (abs < 0.01) return `${sign}<${spec.symbol}0.01`;
    if (abs < 1) {
      return `${sign}${spec.symbol}${abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `${sign}${spec.symbol}${abs.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  }

  if (abs === 0) return `${spec.symbol}0.00`;
  if (abs < 0.0001) return `${sign}<${spec.symbol}0.0001`;
  if (abs < 0.01 && Number(abs.toFixed(4)) < 0.01) {
    const text4 = abs.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    return `${sign}${spec.symbol}${text4}`;
  }
  const text2 = abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}${spec.symbol}${text2}`;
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
