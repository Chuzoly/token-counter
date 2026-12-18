import { describe, expect, it } from "vitest";
import { estimateCost } from "./cost";
import { CODE_FENCE_SAMPLE, VERBOSE_PROMPT } from "./presets";
import { simplifyPrompt } from "./trimmer";

const day = new Date("2026-12-18T10:00:00+08:00");

describe("simplifyPrompt", () => {
  it("strips Chinese filler and keeps the request as bullets", () => {
    const result = simplifyPrompt(
      "你好，请问你可以帮我一下吗？我想问一下就是说，基本上来说，我想让你帮我写一段产品介绍。其实我觉得应该简洁一点。简单来说就是要突出 Token Counter。非常感谢你的帮助",
      { modelId: "gpt-4o-mini", asOf: day },
    );
    expect(result.simplified).toBe(
      ["- 写一段产品介绍。", "- 应该简洁一点。", "- 突出 Token Counter。"].join("\n"),
    );
    expect(result.simplified).not.toMatch(/你好|非常感谢|基本上来说|简单来说|其实我觉得/);
    expect(result.savedTokens).toBe(result.originalTokens - result.simplifiedTokens);
    expect(result.savedTokens).toBeGreaterThan(0);
    expect(result.savedPercent).toBeCloseTo((result.savedTokens / result.originalTokens) * 100, 8);
  });

  it("strips English openers, closers, and hedging", () => {
    const result = simplifyPrompt(
      "Hi there, could you please help me with writing a release note. I was wondering if you could keep it under 80 words. In order to stay precise, mention version 1.0.0. At this point in time we support Chrome and Edge. Due to the fact that counting is local, say zero upload. Thank you so much in advance.",
      { modelId: "gpt-4o-mini", asOf: day },
    );
    expect(result.simplified).toBe(
      [
        "- Writing a release note.",
        "- Keep it under 80 words.",
        "- To stay precise, mention version 1.0.0.",
        "- Now we support Chrome and Edge.",
        "- Because counting is local, say zero upload.",
      ].join("\n"),
    );
    expect(result.simplified).not.toMatch(/basically|actually|thank you|in order to|at this point/i);
    expect(result.simplified).toContain("1.0.0");
    expect(result.simplified).toContain("80");
  });

  it("handles mixed prompts without dropping numbers or model names", () => {
    const result = simplifyPrompt(
      "你好，请问你可以帮我一下吗 Basically, compare GPT-6.3 Astra and Claude Fable 5.2. 请保留 2026-12-18。Thank you so much in advance.",
      { modelId: "gpt-6.3-astra", provider: "openai", asOf: day },
    );
    expect(result.simplified).toContain("GPT-6.3 Astra");
    expect(result.simplified).toContain("Claude Fable 5.2");
    expect(result.simplified).toContain("2026-12-18");
    expect(result.simplified).not.toMatch(/Basically|Thank you so much|请问你/);
    expect(result.savedTokens).toBeGreaterThan(0);
  });

  it("deduplicates repeated clauses and collapses blank lines", () => {
    const duplicated = simplifyPrompt("写一个 JSON 接口。写一个 JSON 接口。请写一个 JSON 接口。", {
      modelId: "gpt-4o-mini",
      asOf: day,
    });
    expect(duplicated.simplified).toBe("写一个 JSON 接口。");

    const spaced = simplifyPrompt("写一个接口。\n\n\n\n请保留 3 个示例。", {
      modelId: "gpt-4o-mini",
      asOf: day,
    });
    expect(spaced.simplified).toBe("写一个接口。\n保留 3 个示例。");
    expect(spaced.simplified).not.toMatch(/\n{3,}/);
  });

  it("leaves fenced code untouched, including filler that appears inside it", () => {
    const code = [
      "```js",
      "function thanks() {",
      "  // basically return due to the fact that",
      '  return "非常感谢你的帮助";',
      "}",
      "```",
    ].join("\n");
    const result = simplifyPrompt(`请帮我解释下面的代码。谢谢\n\n${code}`, {
      modelId: "gpt-4o-mini",
      asOf: day,
    });
    expect(result.simplified.startsWith("解释下面的代码。")).toBe(true);
    expect(result.simplified).toContain(code);
    expect(result.simplified).toContain("basically return due to the fact that");
    expect(result.simplified).toContain('return "非常感谢你的帮助"');
    expect(result.savedTokens).toBeGreaterThan(0);
  });

  it("preserves inline code and does not grow an already concise prompt", () => {
    const result = simplifyPrompt("请解释 `basically due to the fact that` 这个短语。", {
      modelId: "gpt-4o-mini",
      asOf: day,
    });
    expect(result.simplified).toContain("`basically due to the fact that`");
    const concise = simplifyPrompt("写一个 JSON 接口。", { modelId: "gpt-4o-mini", asOf: day });
    expect(concise.simplifiedTokens).toBeLessThanOrEqual(concise.originalTokens);
    expect(concise.simplified).toContain("JSON");
    expect(simplifyPrompt("").simplified).toBe("");
    const blank = simplifyPrompt("  \n\n ", { modelId: "gpt-4o-mini", asOf: day });
    expect(blank.simplified).toBe("");
    expect(blank.savedTokens).toBe(blank.originalTokens);
    expect(simplifyPrompt("谢谢", { modelId: "gpt-4o-mini", asOf: day }).simplified).toBe("");
  });

  it("prices token savings with the selected model, including tier changes", () => {
    const result = simplifyPrompt(VERBOSE_PROMPT, {
      modelId: "gpt-4o-mini",
      provider: "openai",
      asOf: day,
    });
    expect(result.simplified).toContain("2026-12-18");
    expect(result.simplified).toContain("$8/$40");
    expect(result.simplified).toContain(CODE_FENCE_SAMPLE);
    expect(result.simplified).toContain("basically do not rewrite");
    expect(result.savedPercent).toBeGreaterThan(15);
    const before = estimateCost({ modelId: "gpt-4o-mini", inputTokens: result.originalTokens, asOf: day });
    const after = estimateCost({ modelId: "gpt-4o-mini", inputTokens: result.simplifiedTokens, asOf: day });
    expect(result.savedCostUsd).toBeCloseTo(before.inputCostUsd - after.inputCostUsd, 8);

    const haiku = simplifyPrompt(VERBOSE_PROMPT, {
      modelId: "claude-haiku-5-5",
      provider: "anthropic",
      asOf: day,
    });
    const haikuBefore = estimateCost({
      modelId: "claude-haiku-5-5",
      inputTokens: haiku.originalTokens,
      asOf: day,
    });
    const haikuAfter = estimateCost({
      modelId: "claude-haiku-5-5",
      inputTokens: haiku.simplifiedTokens,
      asOf: day,
    });
    expect(haiku.savedCostUsd).toBeCloseTo(Math.max(0, haikuBefore.inputCostUsd - haikuAfter.inputCostUsd), 8);
    expect(haiku.originalTokens).not.toBe(result.originalTokens);
  });
});
