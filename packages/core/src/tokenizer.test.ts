import { countTokens } from "gpt-tokenizer/encoding/o200k_base";
import { describe, expect, it } from "vitest";
import {
  CLAUDE_TOKEN_MULTIPLIER,
  countCharacters,
  countClaudeTokens,
  countGeminiTokens,
  countOpenAITokens,
  estimateGeminiTokens,
  measurePrompt,
} from "./tokenizer";

describe("OpenAI tokenizer", () => {
  it("uses o200k_base exactly and adds no special tokens", () => {
    const samples = ["", "hello world", "你好，世界", "Token Counter 2026", "👍 café", "a\nb"];
    for (const sample of samples) {
      expect(countOpenAITokens(sample)).toBe(sample ? countTokens(sample) : 0);
    }
    expect(countOpenAITokens("hello world")).toBe(2);
    expect(countOpenAITokens("hello")).toBe(1);
  });

  it("counts Unicode characters, not UTF-16 units", () => {
    expect(countCharacters("你好")).toBe(2);
    expect(countCharacters("👍")).toBe(1);
    expect(countCharacters("a  b")).toBe(4);
  });
});

describe("Claude calibration", () => {
  it("is labeled 估算 and equals round(o200k × 1.30)", () => {
    const samples = ["hello world", "请写一段发布说明，保留 2026-12-18。", "The quick brown fox jumps."];
    for (const sample of samples) {
      const base = countOpenAITokens(sample);
      expect(countClaudeTokens(sample)).toBe(Math.round(base * CLAUDE_TOKEN_MULTIPLIER));
    }
    expect(CLAUDE_TOKEN_MULTIPLIER).toBe(1.3);
    expect(countClaudeTokens("")).toBe(0);
    expect(measurePrompt("hello").byProvider.anthropic.label).toBe("估算");
    expect(measurePrompt("hello").byProvider.openai.label).toBe("精确");
  });
});

describe("Gemini calibration", () => {
  it("returns locked estimates for English, digits, and CJK", () => {
    expect(estimateGeminiTokens("")).toBe(0);
    expect(estimateGeminiTokens(" \n\t ")).toBe(0);
    expect(estimateGeminiTokens("Hello")).toBe(1);
    expect(estimateGeminiTokens("Hello, world!")).toBe(5);
    expect(estimateGeminiTokens("The quick brown fox")).toBe(5);
    expect(estimateGeminiTokens("你好")).toBe(1);
    expect(estimateGeminiTokens("人工智能正在改变世界")).toBe(7);
    expect(estimateGeminiTokens("Hello你好")).toBe(3);
    expect(estimateGeminiTokens("2026")).toBe(1);
    expect(estimateGeminiTokens("123456789")).toBe(3);
    expect(estimateGeminiTokens("state-of-the-art")).toBe(4);
    expect(countGeminiTokens("tokenization")).toBe(3);
  });

  it("gives CJK a higher token density than English and labels the count 估算", () => {
    const chinese = "人工智能正在改变软件工程的工作方式";
    const english = "artificial intelligence is changing how software gets built";
    const zhDensity = estimateGeminiTokens(chinese) / Array.from(chinese).length;
    const enDensity = estimateGeminiTokens(english) / Array.from(english).length;
    expect(zhDensity).toBeGreaterThan(enDensity);
    expect(zhDensity).toBeGreaterThan(0.5);
    expect(zhDensity).toBeLessThan(1);
    expect(measurePrompt(chinese).byProvider.google.label).toBe("估算");
  });
});
