import { describe, expect, it } from "vitest";
import {
  MODELS,
  PRICING_SOURCES,
  VERIFIED_ON,
  getModel,
  requireModel,
  resolveRate,
  selectSchedule,
  selectTier,
  shanghaiISODate,
} from "./pricing";

const REQUIRED = [
  "gpt-6.3-astra",
  "gpt-6.2-sol",
  "gpt-6.1-terra",
  "gpt-6-luna",
  "gpt-5.4",
  "gpt-5.4-mini",
  "gpt-4.1",
  "gpt-4o",
  "gpt-4o-mini",
  "claude-fable-5-2",
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "gemini-4-carbon",
  "gemini-4-neon",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-pro-preview",
] as const;

describe("pricing catalog", () => {
  it("is verified on 2026-12-18 and points at official docs", () => {
    expect(VERIFIED_ON).toBe("2026-12-18");
    expect(PRICING_SOURCES.openai).toBe("https://developers.openai.com/api/docs/pricing");
    expect(PRICING_SOURCES.anthropic).toBe("https://platform.claude.com/docs/en/about-claude/pricing");
    expect(PRICING_SOURCES.google).toBe("https://ai.google.dev/gemini-api/docs/pricing");
  });

  it("includes every required flagship and popular model once", () => {
    const ids = MODELS.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of REQUIRED) {
      expect(getModel(id)?.featured).toBe(true);
    }
  });

  it("matches the verified standard rates", () => {
    const rate = (id: string, tokens = 1) => resolveRate(id, tokens, new Date("2026-12-18T08:00:00+08:00"));
    expect(rate("gpt-6.3-astra")).toMatchObject({ inputPerMillion: 8, outputPerMillion: 40 });
    expect(rate("gpt-6.2-sol")).toMatchObject({ inputPerMillion: 2, outputPerMillion: 10 });
    expect(rate("gpt-6.1-terra")).toMatchObject({ inputPerMillion: 1, outputPerMillion: 5 });
    expect(rate("gpt-6-luna")).toMatchObject({ inputPerMillion: 0.1, outputPerMillion: 0.5 });
    expect(rate("gpt-5.4")).toMatchObject({ inputPerMillion: 2.5, outputPerMillion: 15 });
    expect(rate("gpt-5.4-mini")).toMatchObject({ inputPerMillion: 0.75, outputPerMillion: 4.5 });
    expect(rate("gpt-4.1")).toMatchObject({ inputPerMillion: 2, outputPerMillion: 8 });
    expect(rate("gpt-4o")).toMatchObject({ inputPerMillion: 2.5, outputPerMillion: 10 });
    expect(rate("gpt-4o-mini")).toMatchObject({ inputPerMillion: 0.15, outputPerMillion: 0.6 });
    expect(rate("claude-fable-5-2")).toMatchObject({ inputPerMillion: 8, outputPerMillion: 40 });
    expect(rate("claude-opus-5-5")).toMatchObject({ inputPerMillion: 4, outputPerMillion: 20 });
    expect(rate("claude-sonnet-5-5")).toMatchObject({ inputPerMillion: 2, outputPerMillion: 10 });
    expect(rate("claude-haiku-5-5")).toMatchObject({ inputPerMillion: 0.1, outputPerMillion: 0.5 });
    expect(rate("gemini-4-carbon")).toMatchObject({ inputPerMillion: 4, outputPerMillion: 20 });
    expect(rate("gemini-4-neon")).toMatchObject({ inputPerMillion: 3, outputPerMillion: 15 });
    expect(rate("gemini-4-hydrogen")).toMatchObject({ inputPerMillion: 1.5, outputPerMillion: 7.5 });
    expect(rate("gemini-3.8-flash")).toMatchObject({ inputPerMillion: 0.75, outputPerMillion: 3.75 });
    expect(rate("gemini-3.5-flash-lite")).toMatchObject({ inputPerMillion: 0.3, outputPerMillion: 2.5 });
    expect(rate("gemini-3.1-pro-preview")).toMatchObject({ inputPerMillion: 2, outputPerMillion: 12 });
    expect(rate("gpt-6.2-astra")).toMatchObject({ inputPerMillion: 8, outputPerMillion: 40 });
    expect(rate("gpt-6-astra")).toMatchObject({ inputPerMillion: 10, outputPerMillion: 50 });
    expect(rate("gpt-5.6-sol")).toMatchObject({ inputPerMillion: 5, outputPerMillion: 30 });
    expect(rate("gpt-5.6-terra")).toMatchObject({ inputPerMillion: 2, outputPerMillion: 12 });
    expect(rate("gpt-5.6-luna")).toMatchObject({ inputPerMillion: 0.2, outputPerMillion: 1.2 });
    expect(rate("gpt-5.5")).toMatchObject({ inputPerMillion: 5, outputPerMillion: 30 });
    expect(rate("gpt-5.4-nano")).toMatchObject({ inputPerMillion: 0.2, outputPerMillion: 1.25 });
    expect(rate("gpt-4.1-mini")).toMatchObject({ inputPerMillion: 0.4, outputPerMillion: 1.6 });
    expect(rate("gemini-3.6-flash")).toMatchObject({ inputPerMillion: 0.75, outputPerMillion: 3.75 });
    expect(rate("gemini-3.1-flash-lite")).toMatchObject({ inputPerMillion: 0.25, outputPerMillion: 1.5 });
    expect(rate("gemini-3-flash-preview")).toMatchObject({ inputPerMillion: 0.5, outputPerMillion: 3 });
    expect(rate("gemini-2.5-flash-lite")).toMatchObject({ inputPerMillion: 0.1, outputPerMillion: 0.4 });
  });

  it("keeps officially verified context windows for all models", () => {
    expect(requireModel("gpt-6.3-astra").contextWindow).toBe(1_050_000);
    expect(requireModel("gpt-5.4-mini").contextWindow).toBe(400_000);
    expect(requireModel("gpt-4.1").contextWindow).toBe(1_000_000);
    expect(requireModel("gpt-4o").contextWindow).toBe(128_000);
    expect(requireModel("gpt-4o-mini").contextWindow).toBe(128_000);
    expect(requireModel("claude-sonnet-5-5").contextWindow).toBe(1_000_000);
    expect(requireModel("gemini-4-carbon").contextWindow).toBe(1_048_576);
    expect(requireModel("gemini-4-carbon").contextShared).toBe(true);
    expect(requireModel("gpt-5.4").contextWindow).toBe(1_050_000);
    expect(requireModel("gpt-5.6-sol").contextWindow).toBe(1_050_000);
  });
});

describe("tier and schedule selection", () => {
  const day = new Date("2026-12-18T12:00:00+08:00");

  it("switches the whole GPT-6.3 Astra request above 272K", () => {
    expect(resolveRate("gpt-6.3-astra", 272_000, day)).toMatchObject({
      inputPerMillion: 8,
      outputPerMillion: 40,
      tierLabel: "≤272K",
    });
    expect(resolveRate("gpt-6.3-astra", 272_001, day)).toMatchObject({
      inputPerMillion: 16,
      outputPerMillion: 60,
      tierLabel: ">272K",
      warning: null,
    });
  });

  it("switches Claude Haiku 5.5 above 100K prompt tokens", () => {
    expect(resolveRate("claude-haiku-5-5", 100_000, day)).toMatchObject({
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
    });
    expect(resolveRate("claude-haiku-5-5", 100_001, day)).toMatchObject({
      inputPerMillion: 0.5,
      outputPerMillion: 2.5,
    });
  });

  it("switches Gemini 3.1 Pro Preview above 200K", () => {
    expect(resolveRate("gemini-3.1-pro-preview", 200_000, day)).toMatchObject({
      inputPerMillion: 2,
      outputPerMillion: 12,
    });
    expect(resolveRate("gemini-3.1-pro-preview", 200_001, day)).toMatchObject({
      inputPerMillion: 4,
      outputPerMillion: 18,
    });
  });

  it("uses the Gemini 3.8 Flash promo until 2027-01-01 Asia/Shanghai", () => {
    const promoEvening = new Date("2026-12-31T15:30:00Z");
    const newYear = new Date("2026-12-31T16:30:00Z");
    expect(shanghaiISODate(promoEvening)).toBe("2026-12-31");
    expect(shanghaiISODate(newYear)).toBe("2027-01-01");
    expect(resolveRate("gemini-3.8-flash", 10, promoEvening).inputPerMillion).toBe(0.75);
    expect(resolveRate("gemini-3.8-flash", 10, promoEvening).outputPerMillion).toBe(3.75);
    expect(resolveRate("gemini-3.8-flash", 10, newYear)).toMatchObject({
      inputPerMillion: 1.5,
      outputPerMillion: 7.5,
      scheduleLabel: "2027-01-01 起",
    });
    expect(resolveRate("gemini-3.6-flash", 10, new Date("2027-01-01T00:30:00+08:00")).inputPerMillion).toBe(1.5);
  });

  it("warns instead of inventing unpublished long-context rates", () => {
    expect(resolveRate("gpt-5.4", 272_001, day).warning).toMatch(/272K/);
    expect(resolveRate("gpt-5.4", 272_001, day).inputPerMillion).toBe(2.5);
    expect(resolveRate("gpt-6.2-sol", 300_000, day).warning).toBeTruthy();
    expect(resolveRate("gpt-4o", 300_000, day).warning).toBeNull();
    expect(resolveRate("gpt-5.6-sol", 300_000, day).warning).toBeNull();
    expect(resolveRate("gpt-6.3-astra", 300_000, day).warning).toBeNull();
  });

  it("lets a finite non-negative override replace only the provided side", () => {
    const overridden = resolveRate("gpt-6.3-astra", 300_000, day, {
      "gpt-6.3-astra": { inputPerMillion: 1 },
    });
    expect(overridden.inputPerMillion).toBe(1);
    expect(overridden.outputPerMillion).toBe(60);
    expect(overridden.usingOverride).toBe(true);
    expect(overridden.warning).toBeNull();
    const ignored = resolveRate("gpt-4o-mini", 10, day, {
      "gpt-4o-mini": { inputPerMillion: -1, outputPerMillion: Number.NaN },
    });
    expect(ignored.inputPerMillion).toBe(0.15);
    expect(ignored.outputPerMillion).toBe(0.6);
    expect(ignored.usingOverride).toBe(false);
  });

  it("selects tiers by inclusive upper bound", () => {
    const tiers = requireModel("claude-haiku-5-5").schedules[0].tiers;
    expect(selectTier(tiers, 0).inputPerMillion).toBe(0.1);
    expect(selectTier(tiers, 100_000).label).toBe("提示词 ≤100K");
    expect(selectTier(tiers, 100_001).label).toBe("提示词 >100K");
    const flash = selectSchedule(requireModel("gemini-3.8-flash"), new Date("2026-12-18T00:00:00+08:00"));
    expect(flash.label).toBe("促销价（2027-01-01 前）");
  });
});
