import { afterEach, describe, expect, it } from "vitest";
import {
  MODELS,
  VERIFIED_ON,
  applyRemotePricing,
  getPricingUpdatedAt,
  listModels,
  resetPricingToBundled,
  resolveRate,
  validateRemotePricing,
} from "./pricing";

describe("remote pricing validation and fallback", () => {
  afterEach(() => {
    resetPricingToBundled();
  });

  it("accepts a valid remote payload and updates active rates", () => {
    const cloned = structuredClone(MODELS);
    cloned[0].schedules[0].tiers[0].inputPerMillion = 99.5;
    const applied = applyRemotePricing({
      version: "2026-12-20",
      updatedAt: "2026-12-20",
      models: cloned,
    });
    expect(applied).not.toBeNull();
    expect(getPricingUpdatedAt()).toBe("2026-12-20");
    expect(resolveRate(cloned[0].id, 1000).inputPerMillion).toBe(99.5);
  });

  it("keeps bundled context windows when an older remote catalog has null values", () => {
    const cloned = structuredClone(MODELS);
    const target = cloned.find((m) => m.id === "gpt-5.4")!;
    target.contextWindow = null;
    const updated = cloned.find((m) => m.id === "gpt-4o")!;
    updated.contextWindow = 256_000;
    applyRemotePricing({ version: "2026-12-20", updatedAt: "2026-12-20", models: cloned });
    expect(listModels().find((m) => m.id === "gpt-5.4")?.contextWindow).toBe(1_050_000);
    expect(listModels().find((m) => m.id === "gpt-4o")?.contextWindow).toBe(256_000);
  });

  it("rejects malformed payloads and keeps bundled fallback intact", () => {
    expect(validateRemotePricing(null)).toBeNull();
    expect(validateRemotePricing({ models: [] })).toBeNull();
    expect(validateRemotePricing({ models: [{ id: "bad", provider: "unknown" }] })).toBeNull();

    const result = applyRemotePricing({ version: "bad", models: [{ id: "x" }] });
    expect(result).toBeNull();
    expect(getPricingUpdatedAt()).toBe(VERIFIED_ON);
    expect(listModels().length).toBe(MODELS.length);
  });
});
