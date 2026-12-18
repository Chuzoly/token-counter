import { describe, expect, it } from "vitest";
import {
  FREE_MONTHLY_TRIM_LIMIT,
  consumeLocalQuota,
  currentTrimMonth,
  getQuotaStatus,
  normalizeTrimQuota,
} from "./quota";

describe("monthly trim quota", () => {
  const dec = new Date("2026-12-18T12:00:00Z");
  const jan = new Date("2027-01-01T00:00:01Z");

  it("allows 6 free trims in a calendar month and blocks the 7th", () => {
    let state = normalizeTrimQuota(null, dec);
    expect(state).toEqual({ trimMonth: "2026-12", trimCount: 0 });

    for (let i = 1; i <= FREE_MONTHLY_TRIM_LIMIT; i++) {
      const res = consumeLocalQuota("free", state, dec);
      expect(res.allowed).toBe(true);
      expect(res.status.used).toBe(i);
      expect(res.status.remaining).toBe(FREE_MONTHLY_TRIM_LIMIT - i);
      state = res.next;
    }

    const seventh = consumeLocalQuota("free", state, dec);
    expect(seventh.allowed).toBe(false);
    expect(seventh.status.remaining).toBe(0);
    expect(seventh.status.used).toBe(6);
    expect(seventh.next.trimCount).toBe(6);
  });

  it("resets free quota automatically on the 1st of the next month", () => {
    const maxedDec = { trimMonth: "2026-12", trimCount: 6 };
    expect(getQuotaStatus("free", maxedDec, dec).allowed).toBe(false);

    const janStatus = getQuotaStatus("free", maxedDec, jan);
    expect(janStatus.trimMonth).toBe("2027-01");
    expect(janStatus.used).toBe(0);
    expect(janStatus.remaining).toBe(6);
    expect(janStatus.allowed).toBe(true);

    const consumed = consumeLocalQuota("free", maxedDec, jan);
    expect(consumed.allowed).toBe(true);
    expect(consumed.next).toEqual({ trimMonth: "2027-01", trimCount: 1 });
    expect(consumed.status.remaining).toBe(5);
  });

  it("grants unlimited trims to Pro users", () => {
    let state = { trimMonth: currentTrimMonth(dec), trimCount: 25 };
    const status = getQuotaStatus("pro", state, dec);
    expect(status.isPro).toBe(true);
    expect(status.limit).toBeNull();
    expect(status.remaining).toBeNull();
    expect(status.allowed).toBe(true);

    const res = consumeLocalQuota("pro", state, dec);
    expect(res.allowed).toBe(true);
    expect(res.next.trimCount).toBe(26);
    expect(res.status.remaining).toBeNull();
  });

  it("normalizes invalid or negative stored quota safely", () => {
    expect(normalizeTrimQuota({ trimMonth: "2026-12", trimCount: -5 }, dec)).toEqual({
      trimMonth: "2026-12",
      trimCount: 0,
    });
    expect(normalizeTrimQuota({ trimMonth: "2026-12", trimCount: 3.9 }, dec)).toEqual({
      trimMonth: "2026-12",
      trimCount: 3,
    });
  });
});
