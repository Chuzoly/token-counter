import { describe, expect, it } from "vitest";
import {
  evaluateContextUsage,
  evaluateModelContext,
  formatCompactTokens,
  formatContextSummary,
  getContextWindow,
} from "./context";

describe("context window helper", () => {
  it("resolves known model context windows and returns null for unknown models", () => {
    expect(getContextWindow("gpt-6.3-astra")).toBeGreaterThan(0);
    expect(getContextWindow("claude-fable-5-2")).toBeGreaterThan(0);
    expect(getContextWindow("gemini-4-carbon")).toBeGreaterThan(0);
    expect(getContextWindow("does-not-exist")).toBeNull();
  });

  it("classifies severity thresholds: ok <60%, warn 60-85%, high >=85%", () => {
    const ok = evaluateContextUsage(18_400, 128_000);
    expect(ok.severity).toBe("ok");
    expect(Math.round(ok.percent)).toBe(14);
    expect(ok.remainingTokens).toBe(109_600);

    const boundary59 = evaluateContextUsage(59_900, 100_000);
    expect(boundary59.severity).toBe("ok");

    const warn60 = evaluateContextUsage(60_000, 100_000);
    expect(warn60.severity).toBe("warn");

    const warn84 = evaluateContextUsage(84_900, 100_000);
    expect(warn84.severity).toBe("warn");

    const high85 = evaluateContextUsage(85_000, 100_000);
    expect(high85.severity).toBe("high");

    const overflow = evaluateContextUsage(150_000, 100_000);
    expect(overflow.severity).toBe("high");
    expect(overflow.barPercent).toBe(100);
    expect(overflow.remainingTokens).toBe(0);
  });

  it("formats compact token counts and bilingual context summaries", () => {
    expect(formatCompactTokens(850)).toBe("850");
    expect(formatCompactTokens(18_400)).toBe("18.4K");
    expect(formatCompactTokens(128_000)).toBe("128K");
    expect(formatCompactTokens(1_000_000)).toBe("1M");

    const usage = evaluateContextUsage(18_400, 128_000);
    expect(formatContextSummary(usage, "en")).toBe("Context: 18.4K / 128K (14%)");
    expect(formatContextSummary(usage, "zh")).toBe("上下文：18.4K / 128K (14%)");

    const unknownWin = evaluateModelContext("unknown-model", 5000);
    expect(unknownWin.contextWindow).toBeNull();
    expect(formatContextSummary(unknownWin, "en")).toBe("Context: 5K");
  });
});
