import { describe, expect, it } from "vitest";
import { compareCosts, estimateCost } from "./cost";

const day = new Date("2026-12-18T09:00:00+08:00");

describe("cost math", () => {
  it("prices input and optional output on the same tier", () => {
    const short = estimateCost({
      modelId: "gpt-6.3-astra",
      inputTokens: 272_000,
      outputTokens: 1_000,
      asOf: day,
    });
    expect(short.inputCostUsd).toBeCloseTo((272_000 * 8) / 1_000_000, 8);
    expect(short.outputCostUsd).toBeCloseTo((1_000 * 40) / 1_000_000, 8);
    expect(short.totalCostUsd).toBeCloseTo(short.inputCostUsd + short.outputCostUsd, 8);

    const long = estimateCost({
      modelId: "gpt-6.3-astra",
      inputTokens: 272_001,
      outputTokens: 1_000,
      asOf: day,
    });
    expect(long.inputCostUsd).toBeCloseTo((272_001 * 16) / 1_000_000, 8);
    expect(long.outputCostUsd).toBeCloseTo((1_000 * 60) / 1_000_000, 8);
  });

  it("prices a million mini tokens at the verified $0.15 / $0.60", () => {
    const cost = estimateCost({
      modelId: "gpt-4o-mini",
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      asOf: day,
    });
    expect(cost.inputCostUsd).toBeCloseTo(0.15, 8);
    expect(cost.outputCostUsd).toBeCloseTo(0.6, 8);
  });

  it("uses each provider's own tokenizer in the comparison table", () => {
    const rows = compareCosts({ text: "hello world", outputTokens: 0, asOf: day, featuredOnly: true });
    const astra = rows.find((row) => row.modelId === "gpt-6.3-astra");
    const fable = rows.find((row) => row.modelId === "claude-fable-5-2");
    const carbon = rows.find((row) => row.modelId === "gemini-4-carbon");
    expect(astra?.accuracyLabel).toBe("精确");
    expect(fable?.accuracyLabel).toBe("估算");
    expect(carbon?.accuracyLabel).toBe("估算");
    expect(astra?.inputTokens).toBe(2);
    expect(fable?.inputTokens).toBeGreaterThan(astra!.inputTokens);
    expect(rows.filter((row) => row.provider === "openai").every((row) => row.inputTokens === astra?.inputTokens)).toBe(
      true,
    );
  });

  it("returns zero for an empty prompt", () => {
    const cost = estimateCost({ modelId: "gpt-4o", inputTokens: 0, outputTokens: 0, asOf: day });
    expect(cost.inputCostUsd).toBe(0);
    expect(cost.totalCostUsd).toBe(0);
  });

  it("applies overrides before tier prices", () => {
    const cost = estimateCost({
      modelId: "claude-haiku-5-5",
      inputTokens: 100_001,
      outputTokens: 0,
      asOf: day,
      overrides: { "claude-haiku-5-5": { inputPerMillion: 0.1, outputPerMillion: 0.5 } },
    });
    expect(cost.inputPerMillion).toBe(0.1);
    expect(cost.inputCostUsd).toBeCloseTo((100_001 * 0.1) / 1_000_000, 8);
    expect(cost.usingOverride).toBe(true);
  });
});
