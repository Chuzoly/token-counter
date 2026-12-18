import { describe, expect, it } from "vitest";
import { buildAiTrimSystemPrompt, buildDeepSimplifyRequest, normalizeAiTrimMode, officialApiHost, parseDeepSimplifyResponse } from "./ai";

describe("deep simplify requests", () => {
  it("calls only the official host for each provider", () => {
    const prompt = "请保留数字 42，不要改 `code`。";
    const openai = buildDeepSimplifyRequest("openai", "gpt-6-luna", prompt, "sk-test");
    const anthropic = buildDeepSimplifyRequest("anthropic", "claude-haiku-5-5", prompt, "sk-ant");
    const google = buildDeepSimplifyRequest("google", "gemini-3.5-flash-lite", prompt, "gem-key");

    expect(new URL(openai.url).host).toBe(officialApiHost("openai"));
    expect(openai.url).toBe("https://api.openai.com/v1/chat/completions");
    expect(openai.init.headers.Authorization).toBe("Bearer sk-test");
    expect(openai.init.body).toContain(prompt);
    expect(openai.url).not.toContain("sk-test");

    expect(new URL(anthropic.url).host).toBe("api.anthropic.com");
    expect(anthropic.init.headers["x-api-key"]).toBe("sk-ant");
    expect(anthropic.init.headers["anthropic-version"]).toBe("2023-06-01");
    expect(anthropic.init.body).toContain(prompt);

    const geminiUrl = new URL(google.url);
    expect(geminiUrl.host).toBe("generativelanguage.googleapis.com");
    expect(geminiUrl.pathname).toContain("/models/gemini-3.5-flash-lite:generateContent");
    expect(geminiUrl.searchParams.get("key")).toBe("gem-key");
    expect(google.init.body).toContain("42");
    expect(google.init.headers.Authorization).toBeUndefined();
  });

  it("reads the text field from each official response shape", () => {
    expect(
      parseDeepSimplifyResponse("openai", { choices: [{ message: { content: "  保留 42  " } }] }),
    ).toBe("保留 42");
    expect(
      parseDeepSimplifyResponse("anthropic", {
        content: [{ type: "text", text: "- 保留 42" }],
      }),
    ).toBe("- 保留 42");
    expect(
      parseDeepSimplifyResponse("google", {
        candidates: [{ content: { parts: [{ text: "保留 " }, { text: "42" }] } }],
      }),
    ).toBe("保留 42");
    expect(() => parseDeepSimplifyResponse("openai", { error: { message: "bad key" } })).toThrow(/bad key/);
  });
});

describe("AI trim modes", () => {
  it("normalizes modes gracefully and defaults unknown values to compact", () => {
    expect(normalizeAiTrimMode("compact")).toBe("compact");
    expect(normalizeAiTrimMode("english")).toBe("english");
    expect(normalizeAiTrimMode("structured")).toBe("structured");
    expect(normalizeAiTrimMode("unknown")).toBe("compact");
    expect(normalizeAiTrimMode(undefined)).toBe("compact");
  });

  it("builds distinct instructions for compact, english, and structured modes", () => {
    const compact = buildAiTrimSystemPrompt("compact", "zh");
    const english = buildAiTrimSystemPrompt("english", "zh");
    const structured = buildAiTrimSystemPrompt("structured", "en");

    expect(compact).toContain("Simplified Chinese");
    expect(compact).toContain("prompt compressor");
    expect(english).toContain("Translate non-English prompts");
    expect(english).toContain("English prompt");
    expect(structured).toContain("structured Markdown bullet points");
    expect(structured).toContain("English");
  });
});
