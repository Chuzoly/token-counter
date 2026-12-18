import type { Provider } from "./pricing";

export const DEEP_SIMPLIFY_INSTRUCTION = [
  "你是提示词精简器。把用户的提示词改写成直接、紧凑的祈使句或条目。",
  "必须原样保留所有技术术语、约束、数字、专有名词和代码块，代码块里的字符不要改。",
  "删掉寒暄、感谢、口头禅和重复表达。",
  "只输出精简后的提示词本身，不要解释，不要加标题。",
].join("\n");

export interface DeepSimplifyRequest {
  url: string;
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
  };
}

export function buildDeepSimplifyRequest(
  provider: Provider,
  model: string,
  prompt: string,
  apiKey: string,
): DeepSimplifyRequest {
  if (provider === "openai") {
    return {
      url: "https://api.openai.com/v1/chat/completions",
      init: {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            { role: "system", content: DEEP_SIMPLIFY_INSTRUCTION },
            { role: "user", content: prompt },
          ],
        }),
      },
    };
  }
  if (provider === "anthropic") {
    return {
      url: "https://api.anthropic.com/v1/messages",
      init: {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          temperature: 0.2,
          system: DEEP_SIMPLIFY_INSTRUCTION,
          messages: [{ role: "user", content: prompt }],
        }),
      },
    };
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  return {
    url,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${DEEP_SIMPLIFY_INSTRUCTION}\n\n---\n\n${prompt}` }],
          },
        ],
        generationConfig: { temperature: 0.2 },
      }),
    },
  };
}

export function parseDeepSimplifyResponse(provider: Provider, payload: unknown): string {
  const data = payload as {
    choices?: Array<{ message?: { content?: string } }>;
    content?: Array<{ type?: string; text?: string }>;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (data?.error?.message) throw new Error(data.error.message);
  if (provider === "openai") {
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("OpenAI 没有返回文本");
    return text;
  }
  if (provider === "anthropic") {
    const text = data.content?.find((block) => block.type === "text")?.text?.trim();
    if (!text) throw new Error("Anthropic 没有返回文本");
    return text;
  }
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini 没有返回文本");
  return text;
}

export function officialApiHost(provider: Provider): string {
  if (provider === "openai") return "api.openai.com";
  if (provider === "anthropic") return "api.anthropic.com";
  return "generativelanguage.googleapis.com";
}

export type AiTrimMode = "compact" | "english" | "structured";

export const AI_TRIM_MODES: readonly AiTrimMode[] = ["compact", "english", "structured"] as const;

export function normalizeAiTrimMode(mode: unknown): AiTrimMode {
  if (mode === "english" || mode === "structured" || mode === "compact") return mode;
  return "compact";
}

export function buildAiTrimSystemPrompt(mode: AiTrimMode, language?: "en" | "zh"): string {
  const cleanMode = normalizeAiTrimMode(mode);
  const preserve =
    "Preserve 100% of the exact intent, requirements, constraints, numbers, URLs, variable names, and code blocks verbatim.";
  const outputRule =
    "Return ONLY the rewritten prompt text with no preamble, no surrounding quotes, and no explanation.";

  if (cleanMode === "english") {
    return [
      "You are an expert prompt optimizer and translator.",
      "Translate non-English prompts (such as Chinese, Japanese, or Korean) into a concise, high-precision English prompt to save 35-50% tokens.",
      "If the prompt is already in English, compress it concisely in English.",
      preserve,
      "Keep code blocks, quoted identifiers, and exact target-output language requests intact.",
      outputRule,
    ].join(" ");
  }

  const langHint =
    language === "zh"
      ? "The prompt is in Simplified Chinese; keep the output in Simplified Chinese."
      : language === "en"
        ? "The prompt is in English; keep the output in English."
        : "Keep the exact same language as the input prompt.";

  if (cleanMode === "structured") {
    return [
      "You are an expert prompt architect.",
      "Rewrite the user's prompt into clean, token-efficient structured Markdown bullet points (Goal, Constraints, Input/Output) for clearer LLM execution.",
      preserve,
      "Remove polite filler, repetition, and verbosity.",
      langHint,
      outputRule,
    ].join(" ");
  }

  return [
    "You are an expert prompt compressor.",
    "Rewrite the user's prompt to use significantly fewer tokens while preserving exact meaning.",
    preserve,
    "Remove polite filler, repetition, and verbosity without losing meaning.",
    langHint,
    outputRule,
  ].join(" ");
}
