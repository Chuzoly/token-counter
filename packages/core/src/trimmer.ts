import { estimateCost } from "./cost";
import { defaultModelId, type PriceOverrides, type Provider } from "./pricing";
import { countTokensForProvider } from "./tokenizer";

export interface TrimResult {
  original: string;
  simplified: string;
  originalTokens: number;
  simplifiedTokens: number;
  savedTokens: number;
  savedPercent: number;
  savedCostUsd: number;
}

export interface SimplifyOptions {
  provider?: Provider;
  modelId?: string;
  asOf?: Date;
  overrides?: PriceOverrides;
}

const LEADING: RegExp[] = [
  /^你好[，,！!\s]+/u,
  /^您好[，,！!\s]+/u,
  /^请问你(?:可以|能)帮我一下吗[？?。.\s]*/u,
  /^我想问一下就是说[，,：:\s]*/u,
  /^我想问一下[，,：:\s]*/u,
  /^就是说[，,：:\s]*/u,
  /^hi there[,!]+\s*/i,
  /^hello there[,!]+\s*/i,
  /^hello[,!]+\s*/i,
  /^i was wondering if you could\s+/i,
  /^could you please help me with\s+/i,
  /^could you please\s+/i,
  /^can you please\s+/i,
  /^would you mind\s+/i,
  /^i want you to\s+/i,
  /^i need you to\s+/i,
  /^please help me\s+/i,
  /^please\s+/i,
  /^我想让你/u,
  /^想让你/u,
  /^我希望你/u,
  /^希望你/u,
  /^请你帮我/u,
  /^请帮我/u,
  /^帮我/u,
  /^请你/u,
  /^请/u,
  /^麻烦你了?[，,\s]*/u,
  /^不好意思[，,\s]*/u,
  /^另外[，,\s]*/u,
  /^还有[，,\s]*/u,
  /^以及[，,\s]*/u,
  /^同时[，,\s]*/u,
  /^并且[，,\s]*/u,
  /^要(?=[\u4e00-\u9fff])/u,
  /^and also[,，\s]*/i,
  /^also[,，\s]*/i,
  /^help me\s+/i,
];

const TRAILING: RegExp[] = [
  /[，,\s]*非常感谢你的帮助[！!。.]?$/u,
  /[，,\s]*谢谢你的帮助[！!。.]?$/u,
  /[，,\s]*非常感谢[！!。.]?$/u,
  /[，,\s]*不胜感激[！!。.]?$/u,
  /[，,\s]*谢谢(?:啦|了)?[！!。.]?$/u,
  /[.!\s,]*thank you so much in advance[.!]?\s*$/i,
  /[.!\s,]*thanks so much in advance[.!]?\s*$/i,
  /[.!\s,]*thank you so much[.!]?\s*$/i,
  /[.!\s,]*thanks in advance[.!]?\s*$/i,
  /[.!\s,]*many thanks[.!]?\s*$/i,
];

const REPLACEMENTS: Array<[RegExp, string]> = [
  [/基本上来说[，,]?\s*/g, ""],
  [/其实我觉得[，,]?\s*/g, ""],
  [/简单来说就是\s*/g, ""],
  [/简单来说[，,]?\s*/g, ""],
  [/说实话[，,]?\s*/g, ""],
  [/\bin order to\b/gi, "to"],
  [/\bat this point in time\b/gi, "now"],
  [/\bdue to the fact that\b/gi, "because"],
  [/\bbasically,?\s*/gi, ""],
  [/\bactually,?\s*/gi, ""],
  [/\bjust wanted to\b/gi, ""],
  [/\ba little bit\b/gi, ""],
];

const FENCE = /```[\s\S]*?```|```[\s\S]*$/g;
const INLINE_CODE = /`[^`\n]+`/g;

function protectInline(text: string): { text: string; blocks: string[] } {
  const blocks: string[] = [];
  const next = text.replace(INLINE_CODE, (match) => {
    const token = `\uE000${blocks.length}\uE001`;
    blocks.push(match);
    return token;
  });
  return { text: next, blocks };
}

function restoreInline(text: string, blocks: string[]): string {
  return text.replace(/\uE000(\d+)\uE001/g, (_, index: string) => blocks[Number(index)] ?? "");
}

function applyReplacements(text: string): string {
  let next = text.replace(/\r\n/g, "\n");
  for (const [pattern, replacement] of REPLACEMENTS) {
    next = next.replace(pattern, replacement);
  }
  return next.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n");
}

function maskDecimals(text: string): string {
  return text.replace(/\d+(?:\.\d+)+/g, (match) => match.replaceAll(".", "§"));
}

function unmaskDecimals(text: string): string {
  return text.replaceAll("§", ".");
}

function splitClauses(text: string): string[] {
  const masked = maskDecimals(text);
  return masked
    .split(/\n+|(?<=[。！？!?])\s*|(?<=\.)\s+/)
    .map((part) => unmaskDecimals(part).trim())
    .filter(Boolean);
}

function cleanSentence(raw: string): string {
  let sentence = raw.trim();
  let previous = "";
  let guard = 0;
  while (sentence && sentence !== previous && guard < 24) {
    previous = sentence;
    guard += 1;
    let changed = false;
    for (const pattern of LEADING) {
      if (pattern.test(sentence)) {
        sentence = sentence.replace(pattern, "").trim();
        changed = true;
        break;
      }
    }
    if (changed) continue;
    for (const pattern of TRAILING) {
      if (pattern.test(sentence)) {
        sentence = sentence.replace(pattern, "").trim();
        break;
      }
    }
  }
  return sentence.replace(/^[,，。.!！？?\s]+/u, "").replace(/[ \t]+$/u, "").trim();
}

function sentenceKey(sentence: string): string {
  return sentence.toLowerCase().replace(/[\s。！？!?.,，、；;:：]+/gu, "");
}

function capitalize(sentence: string): string {
  return sentence.replace(/^[a-z]/, (letter) => letter.toUpperCase());
}

function joinSentences(sentences: string[], bullets: boolean): string {
  if (sentences.length === 0) return "";
  if (!bullets || sentences.length === 1) return sentences.join("\n");
  return sentences.map((sentence) => `- ${sentence}`).join("\n");
}

function simplifyProse(text: string, bullets: boolean): string {
  const { text: protectedText, blocks } = protectInline(text);
  const replaced = applyReplacements(protectedText);
  const cleaned = splitClauses(replaced)
    .map(cleanSentence)
    .map(capitalize)
    .filter(Boolean);
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const sentence of cleaned) {
    const key = sentenceKey(sentence);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(sentence);
  }
  return restoreInline(joinSentences(unique, bullets), blocks).trim();
}

function simplifyDocument(text: string, bullets: boolean): string {
  const parts: Array<{ type: "code" | "prose"; value: string }> = [];
  const fence = new RegExp(FENCE.source, "g");
  let last = 0;
  for (const match of text.matchAll(fence)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ type: "prose", value: text.slice(last, index) });
    parts.push({ type: "code", value: match[0] });
    last = index + match[0].length;
  }
  if (last < text.length || parts.length === 0) {
    parts.push({ type: "prose", value: text.slice(last) });
  }
  const chunks: string[] = [];
  for (const part of parts) {
    if (part.type === "code") {
      if (part.value) chunks.push(part.value);
      continue;
    }
    const prose = simplifyProse(part.value, bullets);
    if (prose) chunks.push(prose);
  }
  return chunks.join("\n\n").trim();
}

function tokenLength(provider: Provider, text: string): number {
  return countTokensForProvider(provider, text);
}

/**
 * Local instant simplifier. No network. Preserves fenced and inline code,
 * numbers, and words that are not on the fluff list.
 */
export function simplifyLocal(text: string, provider: Provider = "openai"): string {
  const original = text ?? "";
  if (!original.trim()) return "";
  const withBullets = simplifyDocument(original, true);
  if (tokenLength(provider, withBullets) <= tokenLength(provider, original)) return withBullets;
  const plain = simplifyDocument(original, false);
  if (tokenLength(provider, plain) <= tokenLength(provider, original)) return plain;
  return original;
}

export function measureTrimSavings(
  original: string,
  simplified: string,
  options: SimplifyOptions = {},
): TrimResult {
  const provider = options.provider ?? "openai";
  const modelId = options.modelId ?? defaultModelId(provider);
  const asOf = options.asOf ?? new Date();
  const originalTokens = tokenLength(provider, original);
  const simplifiedTokens = tokenLength(provider, simplified);
  const savedTokens = Math.max(0, originalTokens - simplifiedTokens);
  const savedPercent = originalTokens === 0 ? 0 : (savedTokens / originalTokens) * 100;
  const before = estimateCost({
    modelId,
    inputTokens: originalTokens,
    outputTokens: 0,
    asOf,
    overrides: options.overrides,
  });
  const after = estimateCost({
    modelId,
    inputTokens: simplifiedTokens,
    outputTokens: 0,
    asOf,
    overrides: options.overrides,
  });
  return {
    original,
    simplified,
    originalTokens,
    simplifiedTokens,
    savedTokens,
    savedPercent,
    savedCostUsd: Math.max(0, before.inputCostUsd - after.inputCostUsd),
  };
}

export function simplifyPrompt(text: string, options: SimplifyOptions = {}): TrimResult {
  const original = text ?? "";
  const provider = options.provider ?? "openai";
  const simplified = simplifyLocal(original, provider);
  return measureTrimSavings(original, simplified, { ...options, provider });
}
