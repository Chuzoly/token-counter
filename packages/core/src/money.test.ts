import { describe, expect, it } from "vitest";
import { formatSavingsBadge } from "./cost";
import { formatMoney } from "./format";
import {
  CURRENCIES,
  DEFAULT_PREFERENCES,
  PREFS_UPDATE_MESSAGE,
  isPreferencesPayload,
  normalizePreferences,
} from "./money";
import { simplifyPrompt } from "./trimmer";

describe("display currency", () => {
  it("defaults to English and USD", () => {
    expect(DEFAULT_PREFERENCES).toEqual({ language: "en", currency: "USD" });
    expect(PREFS_UPDATE_MESSAGE).toBe("TOKEN_COUNTER_PREFS_UPDATE");
    expect(formatMoney(1.5, "USD")).toBe("$1.50");
    expect(formatMoney(0, "EUR")).toBe("€0.00");
  });

  it("converts with the labeled reference rates", () => {
    expect(CURRENCIES.map((item) => item.code)).toEqual(["USD", "MYR", "CNY", "EUR", "GBP", "SGD", "JPY"]);
    expect(CURRENCIES.find((item) => item.code === "MYR")?.perUsd).toBe(4.1825);
    expect(formatMoney(1, "MYR")).toBe("RM4.18");
    expect(formatMoney(1, "JPY")).toBe("JP¥161");
    expect(formatMoney(1, "CNY")).toBe("¥6.71");
    expect(formatSavingsBadge(42, 28, 0.00034)).toBe("Save 42 tokens (-28%) · Save $0.0003");
    expect(formatSavingsBadge(42, 28, 0.00034, { language: "zh", currency: "EUR" })).toContain("省 42 tokens");
  });

  it("accepts only the website preference payload", () => {
    expect(isPreferencesPayload({ language: "zh", currency: "SGD" })).toBe(true);
    expect(isPreferencesPayload({ language: "fr", currency: "USD" })).toBe(false);
    expect(normalizePreferences({ language: "nope", currency: "MYR" })).toEqual({ language: "en", currency: "MYR" });
    expect(normalizePreferences(null)).toEqual(DEFAULT_PREFERENCES);
  });

  it("keeps trimming Chinese and English text independent of UI language", () => {
    const zh = simplifyPrompt("你好，其实我觉得这个方案基本上来说可以。请保留 3 个示例。");
    const en = simplifyPrompt("Hello, I just wanted to say that we should basically keep the API limit at 3.");
    expect(zh.simplified.length).toBeLessThan(zh.original.length);
    expect(en.simplified.toLowerCase()).toContain("api");
    expect(en.simplified).toContain("3");
    expect(zh.simplified).toContain("3");
  });
});

import { normalizeAuthSession, normalizeSavings } from "./money";

describe("auth session & savings normalization", () => {
  it("normalizes valid auth session and rejects invalid payloads", () => {
    expect(normalizeAuthSession(null)).toBeNull();
    expect(normalizeAuthSession({ email: "invalid", sessionToken: "short" })).toBeNull();
    const valid = normalizeAuthSession({
      email: "  User@Example.com ",
      sessionToken: "a1b2c3d4e5f6a1b2c3d4e5f6",
      savings: { monthKey: "2026-12", monthTokens: 120.4, monthUsd: 0.0042, monthTrims: 2, totalTokens: 500, totalUsd: 0.02, totalTrims: 5 },
    });
    expect(valid).not.toBeNull();
    expect(valid?.email).toBe("user@example.com");
    expect(valid?.savings?.monthTokens).toBe(120);
    expect(valid?.savings?.totalTrims).toBe(5);
  });

  it("clamps negative savings to 0", () => {
    const s = normalizeSavings({ monthKey: "2026-12", monthTokens: -5, monthUsd: -1, totalTokens: 10, totalUsd: 0.01 });
    expect(s?.monthTokens).toBe(0);
    expect(s?.monthUsd).toBe(0);
    expect(s?.totalTokens).toBe(10);
  });
});

describe("small cost formatting", () => {
  it("formats tiny non-zero costs with 4 decimals or <$0.0001 and >=0.01 with 2 decimals", () => {
    expect(formatMoney(0, "USD")).toBe("$0.00");
    expect(formatMoney(0.00004, "USD")).toBe("<$0.0001");
    expect(formatMoney(0.0004, "USD")).toBe("$0.0004");
    expect(formatMoney(0.000464, "USD")).toBe("$0.0005");
    expect(formatMoney(0.005, "USD")).toBe("$0.0050");
    expect(formatMoney(0.075, "USD")).toBe("$0.08");
    expect(formatMoney(2.5, "USD")).toBe("$2.50");
    expect(formatMoney(12.5, "USD")).toBe("$12.50");
    expect(formatMoney(0, "MYR")).toBe("RM0.00");
    expect(formatMoney(1, "MYR")).toBe("RM4.18");
    expect(formatMoney(0, "JPY")).toBe("JP¥0");
    expect(formatMoney(1, "JPY")).toBe("JP¥161");
  });
});
