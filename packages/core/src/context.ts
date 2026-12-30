import type { Language } from "./money";
import { getModel, type ModelSpec } from "./pricing";

// Context windows: packages/core/src/pricing.json.
// Official sources: https://developers.openai.com/api/docs/models,
// https://platform.claude.com/docs/en/about-claude/models/overview,
// https://aistudio.google.com/docs/models.

export type ContextSeverity = "ok" | "warn" | "high";

export interface ContextUsage {
  usedTokens: number;
  contextWindow: number | null;
  percent: number;
  barPercent: number;
  severity: ContextSeverity;
  remainingTokens: number | null;
}

/** Amber warning threshold (>75%, inclusive at 75%). */
export const CONTEXT_WARN_PERCENT = 75;
/** Red danger threshold (>90%, inclusive at 90%). */
export const CONTEXT_HIGH_PERCENT = 90;
export const CONTEXT_PILL_DOT_PERCENT = 75;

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

export function formatContextPercent(usage: ContextUsage): string {
  if (!usage.contextWindow || usage.usedTokens <= 0) return "0%";
  if (usage.percent < 0.1) return "<0.1%";
  return Number.isInteger(usage.percent) ? `${usage.percent}%` : `${usage.percent.toFixed(1)}%`;
}

/** Compact label for pills & popup bars, e.g. "3.2K / 128K (2.5%)". */
export function formatContextCompact(usage: ContextUsage): string {
  const used = formatCompactTokens(usage.usedTokens);
  if (!usage.contextWindow) return used;
  const win = formatCompactTokens(usage.contextWindow);
  return `${used} / ${win} (${formatContextPercent(usage)})`;
}

export function formatContextSummary(usage: ContextUsage, language: Language = "en"): string {
  const label = language === "zh" ? "上下文" : "Context";
  const sep = language === "zh" ? "：" : ": ";
  const used = formatCompactTokens(usage.usedTokens);
  if (!usage.contextWindow) {
    return `${label}${sep}${used}`;
  }
  const win = formatCompactTokens(usage.contextWindow);
  return `${label}${sep}${used} / ${win} (${formatContextPercent(usage)})`;
}
