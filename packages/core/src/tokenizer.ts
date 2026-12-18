import { countTokens } from "gpt-tokenizer/encoding/o200k_base";
import type { Provider } from "./pricing";

export type Accuracy = "exact" | "estimate";

export interface TokenMeasurement {
  provider: Provider;
  tokens: number;
  accuracy: Accuracy;
  label: "精确" | "估算";
  characters: number;
}

/**
 * Claude 4.7+ uses a newer tokenizer. Anthropic's docs say the same text
 * produces about 30% more tokens than the previous tokenizer. We scale an
 * o200k_base count by this factor and label the result 估算.
 */
export const CLAUDE_TOKEN_MULTIPLIER = 1.3;

/**
 * Gemini local calibration (估算). Google's rule of thumb is about 4 English
 * characters per token. Han text is estimated at 0.72 tokens per character
 * (frequent two-character words merge; most characters stay single tokens).
 * Kana and Hangul use shorter piece rates. These constants are locked by tests.
 */
export const GEMINI_CALIBRATION = {
  latinCharsPerToken: 4,
  hanTokensPerChar: 0.72,
  kanaTokensPerChar: 0.55,
  hangulTokensPerChar: 0.5,
  digitsPerToken: 3,
} as const;

const RUN =
  /[\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{2ebef}]+|[\u3040-\u30ff\u31f0-\u31ff]+|[\uac00-\ud7af]+|[A-Za-z]+(?:['’-][A-Za-z]+)*|\d+(?:[.,]\d+)*|[^\s\u3000]/gu;

export function countCharacters(text: string): number {
  return Array.from(text ?? "").length;
}

export function countOpenAITokens(text: string): number {
  if (!text) return 0;
  return countTokens(text);
}

export function countClaudeTokens(text: string): number {
  const base = countOpenAITokens(text);
  if (!base) return 0;
  return Math.round(base * CLAUDE_TOKEN_MULTIPLIER);
}

function isHan(code: number): boolean {
  return (
    (code >= 0x3400 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0x20000 && code <= 0x2ebef)
  );
}

function isKana(code: number): boolean {
  return (code >= 0x3040 && code <= 0x30ff) || (code >= 0x31f0 && code <= 0x31ff);
}

function isHangul(code: number): boolean {
  return code >= 0xac00 && code <= 0xd7af;
}

function geminiRunUnits(run: string): number {
  const chars = Array.from(run);
  const head = chars[0]?.codePointAt(0) ?? 0;
  if (isHan(head)) return chars.length * GEMINI_CALIBRATION.hanTokensPerChar;
  if (isKana(head)) return chars.length * GEMINI_CALIBRATION.kanaTokensPerChar;
  if (isHangul(head)) return chars.length * GEMINI_CALIBRATION.hangulTokensPerChar;
  if (/^[A-Za-z]/.test(run)) {
    return Math.max(1, chars.length / GEMINI_CALIBRATION.latinCharsPerToken);
  }
  if (/^\d/.test(run)) {
    const digits = chars.filter((char) => char >= "0" && char <= "9").length;
    return Math.max(1, digits / GEMINI_CALIBRATION.digitsPerToken);
  }
  return chars.length;
}

/** Calibrated local Gemini estimate. Empty and whitespace-only text is 0. */
export function estimateGeminiTokens(text: string): number {
  if (!text || !/\S/.test(text)) return 0;
  let units = 0;
  let saw = false;
  for (const match of text.matchAll(RUN)) {
    saw = true;
    units += geminiRunUnits(match[0]);
  }
  if (!saw) return 0;
  return Math.max(1, Math.round(units));
}

export function countGeminiTokens(text: string): number {
  return estimateGeminiTokens(text);
}

export function accuracyFor(provider: Provider): Pick<TokenMeasurement, "accuracy" | "label"> {
  if (provider === "openai") return { accuracy: "exact", label: "精确" };
  return { accuracy: "estimate", label: "估算" };
}

export function countTokensForProvider(provider: Provider, text: string): number {
  if (provider === "openai") return countOpenAITokens(text);
  if (provider === "anthropic") return countClaudeTokens(text);
  return countGeminiTokens(text);
}

export interface PromptMeasurement {
  characters: number;
  byProvider: Record<Provider, TokenMeasurement>;
}

export function measurePrompt(text: string): PromptMeasurement {
  const characters = countCharacters(text);
  const byProvider = {} as Record<Provider, TokenMeasurement>;
  for (const provider of ["openai", "anthropic", "google"] as const) {
    const accuracy = accuracyFor(provider);
    byProvider[provider] = {
      provider,
      tokens: countTokensForProvider(provider, text),
      characters,
      ...accuracy,
    };
  }
  return { characters, byProvider };
}

export const TOKENIZER_NOTES: Record<Provider, string> = {
  openai: "o200k_base BPE（gpt-tokenizer），与 GPT-4o 及后续 OpenAI 模型同一编码。标记为精确。",
  anthropic: "以 o200k_base 为底 × 1.30。Anthropic 说明 Claude 4.7 及之后的新分词器会使同样文本大约多出 30% tokens。标记为估算。",
  google: "本地校准：英文约 4 个字符 / token，汉字约 0.72 token / 字，假名与韩文按更短词块估算。标记为估算。",
};
