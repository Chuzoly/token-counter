import { describe, expect, it } from "vitest";
import {
  evaluateContextUsage,
  evaluateModelContext,
  formatCompactTokens,
  formatContextCompact,
  formatContextPercent,
  formatContextSummary,
  getContextWindow,
} from "./context";
import { MODELS } from "./pricing";

describe("context window helper", () => {
  it("resolves known model context windows and returns null for unknown models", () => {
    expect(getContextWindow("gpt-6.3-astra")).toBe(1_050_000);
    expect(getContextWindow("gpt-4o")).toBe(128_000);
    expect(getContextWindow("claude-fable-5-2")).toBe(1_000_000);
    expect(getContextWindow("gemini-4-carbon")).toBe(1_048_576);
    expect(getContextWindow("does-not-exist")).toBeNull();
  });

  it("defines a positive contextWindow for every model in pricing.json", () => {
    for (const model of MODELS) {
      expect(getContextWindow(model.id), `missing contextWindow for ${model.id}`).toBeGreaterThan(0);
    }
  });

  it("classifies severity thresholds: ok <75%, warn 75-90%, high >=90%", () => {
    const ok = evaluateContextUsage(3_200, 128_000);
    expect(ok.severity).toBe("ok");
    expect(ok.percent).toBe(2.5);
    expect(ok.remainingTokens).toBe(124_800);

    const boundary74 = evaluateContextUsage(74_900, 100_000);
    expect(boundary74.severity).toBe("ok");

    const warn75 = evaluateContextUsage(75_000, 100_000);
    expect(warn75.severity).toBe("warn");

    const warn89 = evaluateContextUsage(89_900, 100_000);
    expect(warn89.severity).toBe("warn");

    const high90 = evaluateContextUsage(90_000, 100_000);
    expect(high90.severity).toBe("high");

    const overflow = evaluateContextUsage(150_000, 100_000);
    expect(overflow.severity).toBe("high");
    expect(overflow.barPercent).toBe(100);
    expect(overflow.remainingTokens).toBe(0);
  });

  it("formats compact token counts, percentages, and bilingual context summaries", () => {
    expect(formatCompactTokens(850)).toBe("850");
    expect(formatCompactTokens(3_200)).toBe("3.2K");
    expect(formatCompactTokens(18_400)).toBe("18.4K");
    expect(formatCompactTokens(128_000)).toBe("128K");
    expect(formatCompactTokens(1_000_000)).toBe("1M");

    const small = evaluateContextUsage(3_200, 128_000);
    expect(formatContextPercent(small)).toBe("2.5%");
    expect(formatContextCompact(small)).toBe("3.2K / 128K (2.5%)");

    const tiny = evaluateContextUsage(50, 1_000_000);
    expect(formatContextPercent(tiny)).toBe("<0.1%");

    const zero = evaluateContextUsage(0, 128_000);
    expect(formatContextPercent(zero)).toBe("0%");

    const usage = evaluateContextUsage(18_400, 128_000);
    expect(formatContextSummary(usage, "en")).toBe("Context: 18.4K / 128K (14.4%)");
    expect(formatContextSummary(usage, "zh")).toBe("上下文：18.4K / 128K (14.4%)");

    const unknownWin = evaluateModelContext("unknown-model", 5000);
    expect(unknownWin.contextWindow).toBeNull();
    expect(formatContextSummary(unknownWin, "en")).toBe("Context: 5K");
  });
});
