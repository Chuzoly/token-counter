import { describe, expect, it } from "vitest";
import {
  DEFAULT_THRESHOLD_SETTINGS,
  checkThresholdAlert,
  formatUsageCsv,
  normalizeThresholdSettings,
  recordUsageEvent,
  summarizeUsage,
  type UsageStore,
} from "./usage";

describe("threshold alerts", () => {
  it("normalizes threshold settings safely", () => {
    expect(normalizeThresholdSettings(undefined)).toEqual(DEFAULT_THRESHOLD_SETTINGS);
    expect(normalizeThresholdSettings({ enabled: false, threshold: 2500 })).toEqual({ enabled: false, threshold: 2500 });
    expect(normalizeThresholdSettings({ enabled: true, threshold: 10 })).toEqual({ enabled: true, threshold: 4000 });
  });

  it("classifies none, warn, and danger severities", () => {
    const cfg = { enabled: true, threshold: 4000 };
    expect(checkThresholdAlert(4000, cfg)).toEqual({ exceeded: false, severity: "none", threshold: 4000 });
    expect(checkThresholdAlert(4001, cfg)).toEqual({ exceeded: true, severity: "warn", threshold: 4000 });
    expect(checkThresholdAlert(6000, cfg)).toEqual({ exceeded: true, severity: "danger", threshold: 4000 });
    expect(checkThresholdAlert(9999, { enabled: false, threshold: 4000 }).exceeded).toBe(false);
  });
});

describe("usage stats aggregation & CSV export", () => {
  it("records events, summarizes 7-day & 30-day windows, and formats CSV", () => {
    const now = new Date("2026-12-18T12:00:00Z");
    let store: UsageStore = { days: {} };
    store = recordUsageEvent(
      store,
      { date: "2026-12-18", modelId: "gpt-6.3-astra", tokens: 1200, usd: 0.0042, tokensSaved: 300, prompts: 1 },
      now,
    );
    store = recordUsageEvent(
      store,
      { date: "2026-12-18", modelId: "claude-fable-5-2", tokens: 800, usd: 0.006, prompts: 1 },
      now,
    );
    store = recordUsageEvent(
      store,
      { date: "2026-12-01", modelId: "gemini-4-carbon", tokens: 5000, usd: 0.015, prompts: 2 },
      now,
    );

    const last7 = summarizeUsage(store, 7, now);
    expect(last7.daily).toHaveLength(7);
    expect(last7.totalPrompts).toBe(2);
    expect(last7.totalTokens).toBe(2000);
    expect(last7.totalTokensSaved).toBe(300);
    expect(last7.totalUsd).toBeCloseTo(0.0102, 6);

    const last30 = summarizeUsage(store, 30, now);
    expect(last30.totalPrompts).toBe(4);
    expect(last30.totalTokens).toBe(7000);
    expect(last30.byModel[0].modelId).toBe("gemini-4-carbon");

    const csv = formatUsageCsv(store, 7, now);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("date,prompts,tokens,estimated_usd,tokens_saved,models");
    expect(lines[lines.length - 1]).toContain("2026-12-18,2,2000,0.010200,300,gpt-6.3-astra:1200;claude-fable-5-2:800");
  });
});
