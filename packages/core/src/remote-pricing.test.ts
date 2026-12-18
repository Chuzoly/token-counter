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
