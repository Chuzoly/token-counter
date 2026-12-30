import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SITES, matchSite } from "./sites";

const here = path.dirname(fileURLToPath(import.meta.url));

describe("site profiles", () => {
  it("matches ChatGPT, Claude, Gemini, Grok, DeepSeek, Perplexity, and Poe hosts", () => {
    expect(SITES.map((site) => site.id)).toEqual([
      "chatgpt",
      "claude",
      "gemini",
      "grok",
      "deepseek",
      "perplexity",
      "poe",
    ]);
    expect(matchSite("grok.com")?.id).toBe("grok");
    expect(matchSite("www.grok.com")?.id).toBe("grok");
    expect(matchSite("chatgpt.com")?.provider).toBe("openai");
    expect(matchSite("claude.ai")?.provider).toBe("anthropic");
    expect(matchSite("gemini.google.com")?.provider).toBe("google");
    expect(matchSite("chat.deepseek.com")?.id).toBe("deepseek");
    expect(matchSite("www.perplexity.ai")?.id).toBe("perplexity");
    expect(matchSite("perplexity.ai")?.id).toBe("perplexity");
    expect(matchSite("poe.com")?.id).toBe("poe");
    expect(matchSite("example.com")).toBeNull();
  });

  it("gives Grok, DeepSeek, Perplexity, and Poe textarea and contenteditable fallbacks", () => {
    for (const id of ["grok", "deepseek", "perplexity", "poe"] as const) {
      const site = SITES.find((s) => s.id === id);
      expect(site?.provider).toBeNull();
      expect(site?.selectors.some((selector) => selector.includes("textarea"))).toBe(true);
      expect(site?.selectors.some((selector) => selector.includes("contenteditable"))).toBe(true);
      expect(site?.messageSelectors.length).toBeGreaterThan(0);
    }
    const grok = SITES.find((site) => site.id === "grok");
    expect(JSON.stringify(grok)).not.toMatch(/xai|grok-4/i);
  });

  it("registers all 7 AI sites in the MV3 manifest", () => {
    const manifest = JSON.parse(
      readFileSync(path.resolve(here, "../public/manifest.json"), "utf8"),
    );
    expect(manifest.manifest_version).toBe(3);
    for (const host of [
      "https://grok.com/*",
      "https://chat.deepseek.com/*",
      "https://www.perplexity.ai/*",
      "https://perplexity.ai/*",
      "https://poe.com/*",
    ]) {
      expect(manifest.content_scripts[0].matches).toContain(host);
      expect(manifest.host_permissions).toContain(host);
    }
    expect(manifest.content_scripts[0].js).toEqual(["content.js"]);
    const sync = manifest.content_scripts.find((script: { js: string[] }) => script.js.includes("sync.js"));
    expect(sync.matches).toEqual(["https://tokencounter.chuzoly.com/*"]);
    expect(manifest.description.length).toBeLessThanOrEqual(132);
    expect(manifest.short_name).toBe("__MSG_extShortName__");
    expect(manifest.default_locale).toBe("en");
    expect(manifest.version).toBe("1.3.0");
    expect(manifest.homepage_url).toBe("https://tokencounter.chuzoly.com/");
    for (const size of ["16", "32", "48", "128"]) expect(manifest.icons[size]).toBe(`icons/icon${size}.png`);
    expect(JSON.stringify(manifest)).not.toMatch(/http:\/\/(localhost|127\.0\.0\.1)/);
    expect(sync.js).toEqual(["sync.js"]);
  });
});
