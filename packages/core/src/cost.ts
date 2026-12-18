import { formatMoney, formatPercent, formatTokens } from "./format";
import type { CurrencyCode, Language } from "./money";
import {
  type PriceOverrides,
  type Provider,
  listModels,
  resolveRate,
  tokensToUsd,
} from "./pricing";
import { accuracyFor, countTokensForProvider, measurePrompt } from "./tokenizer";

export interface CostEstimate {
  modelId: string;
  modelName: string;
  provider: Provider;
  inputTokens: number;
  outputTokens: number;
  inputPerMillion: number;
  outputPerMillion: number;
  tierLabel: string;
  scheduleLabel: string | null;
  usingOverride: boolean;
  warning: string | null;
  accuracyLabel: "精确" | "估算";
  inputCostUsd: number;
  outputCostUsd: number;
  totalCostUsd: number;
}

export function estimateCost(options: {
  modelId: string;
  inputTokens: number;
  outputTokens?: number;
  asOf?: Date;
  overrides?: PriceOverrides;
}): CostEstimate {
  const inputTokens = Math.max(0, Math.round(options.inputTokens));
  const outputTokens = Math.max(0, Math.round(options.outputTokens ?? 0));
  const asOf = options.asOf ?? new Date();
  const rate = resolveRate(options.modelId, inputTokens, asOf, options.overrides);
  const inputCostUsd = tokensToUsd(inputTokens, rate.inputPerMillion);
  const outputCostUsd = tokensToUsd(outputTokens, rate.outputPerMillion);
  return {
    modelId: rate.model.id,
    modelName: rate.model.name,
    provider: rate.model.provider,
    inputTokens,
    outputTokens,
    inputPerMillion: rate.inputPerMillion,
    outputPerMillion: rate.outputPerMillion,
    tierLabel: rate.tierLabel,
    scheduleLabel: rate.scheduleLabel,
    usingOverride: rate.usingOverride,
    warning: rate.warning,
    accuracyLabel: accuracyFor(rate.model.provider).label,
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: inputCostUsd + outputCostUsd,
  };
}

export interface CostRow extends CostEstimate {
  characters: number;
}

export function compareCosts(options: {
  text: string;
  outputTokens?: number;
  asOf?: Date;
  overrides?: PriceOverrides;
  featuredOnly?: boolean;
  providers?: Provider[];
}): CostRow[] {
  const measurement = measurePrompt(options.text);
  const allowed = new Set(options.providers ?? ["openai", "anthropic", "google"]);
  return listModels()
    .filter((model) => allowed.has(model.provider) && (!options.featuredOnly || model.featured))
    .map((model) => {
      const estimate = estimateCost({
        modelId: model.id,
        inputTokens: countTokensForProvider(model.provider, options.text),
        outputTokens: options.outputTokens,
        asOf: options.asOf,
        overrides: options.overrides,
      });
      return { ...estimate, characters: measurement.characters };
    });
}

export function formatSavingsBadge(
  savedTokens: number,
  savedPercent: number,
  savedCostUsd: number,
  options?: { language?: Language; currency?: CurrencyCode },
): string {
  const language = options?.language ?? "en";
  const money = formatMoney(savedCostUsd, options?.currency ?? "USD");
  const pct = formatPercent(savedPercent).replace("%", "");
  const tokens = formatTokens(savedTokens);
  if (language === "zh") return `省 ${tokens} tokens (-${pct}%) · 省 ${money}`;
  return `Save ${tokens} tokens (-${pct}%) · Save ${money}`;
}
