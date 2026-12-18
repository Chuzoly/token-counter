import type { Language } from "./money";
import { getModel, type ModelSpec } from "./pricing";

export type ContextSeverity = "ok" | "warn" | "high";

export interface ContextUsage {
  usedTokens: number;
  contextWindow: number | null;
  percent: number;
  barPercent: number;
  severity: ContextSeverity;
  remainingTokens: number | null;
}

export const CONTEXT_WARN_PERCENT = 60;
export const CONTEXT_HIGH_PERCENT = 85;
export const CONTEXT_PILL_DOT_PERCENT = 80;

export function getContextWindow(modelId: string, models?: ModelSpec[]): number | null {
  const model = models ? models.find((m) => m.id === modelId) : getModel(modelId);
  if (!model || typeof model.contextWindow !== "number" || !Number.isFinite(model.contextWindow) || model.contextWindow <= 0) {
    return null;
  }
  return Math.round(model.contextWindow);
}

export function evaluateContextUsage(usedTokens: number, contextWindow: number | null): ContextUsage {
  const cleanUsed = Math.max(0, Math.round(Number.isFinite(usedTokens) ? usedTokens : 0));
  if (contextWindow == null || !Number.isFinite(contextWindow) || contextWindow <= 0) {
    return {
      usedTokens: cleanUsed,
      contextWindow: null,
      percent: 0,
      barPercent: 0,
      severity: "ok",
      remainingTokens: null,
    };
  }
  const cleanWindow = Math.round(contextWindow);
  const rawPercent = (cleanUsed / cleanWindow) * 100;
  const percent = Math.round(rawPercent * 10) / 10;
  const barPercent = Math.min(100, Math.max(0, rawPercent));
  const severity: ContextSeverity =
    rawPercent >= CONTEXT_HIGH_PERCENT ? "high" : rawPercent >= CONTEXT_WARN_PERCENT ? "warn" : "ok";
  return {
    usedTokens: cleanUsed,
    contextWindow: cleanWindow,
    percent,
    barPercent,
    severity,
    remainingTokens: Math.max(0, cleanWindow - cleanUsed),
  };
}

export function evaluateModelContext(modelId: string, usedTokens: number, models?: ModelSpec[]): ContextUsage {
  return evaluateContextUsage(usedTokens, getContextWindow(modelId, models));
}

export function formatCompactTokens(tokens: number): string {
  const n = Math.max(0, Math.round(Number.isFinite(tokens) ? tokens : 0));
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (n >= 1_000) {
    const k = n / 1_000;
    if (k >= 100) return `${Math.round(k)}K`;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(n);
}

export function formatContextSummary(usage: ContextUsage, language: Language = "en"): string {
  const label = language === "zh" ? "上下文" : "Context";
  const sep = language === "zh" ? "：" : ": ";
  const used = formatCompactTokens(usage.usedTokens);
  if (!usage.contextWindow) {
    return `${label}${sep}${used}`;
  }
  const win = formatCompactTokens(usage.contextWindow);
  const pct = Math.round(usage.percent);
  return `${label}${sep}${used} / ${win} (${pct}%)`;
}
