import { describe, expect, it } from "vitest";
import {
  DEFAULT_RATING_STATE,
  RATING_INITIAL_THRESHOLD,
  RATING_SNOOZE_DELTA,
  applyRatingAction,
  normalizeRatingState,
  recordMeaningfulUse,
  shouldShowRatingPrompt,
} from "./rating";

describe("rating prompt state machine", () => {
  it("shows only after reaching the 20-use threshold", () => {
    let state = { ...DEFAULT_RATING_STATE };
    expect(shouldShowRatingPrompt(state)).toBe(false);

    state = recordMeaningfulUse(state, RATING_INITIAL_THRESHOLD - 1);
    expect(shouldShowRatingPrompt(state)).toBe(false);

    state = recordMeaningfulUse(state, 1);
    expect(state.uses).toBe(20);
    expect(shouldShowRatingPrompt(state)).toBe(true);
  });

  it("never shows again after rating or dismissing", () => {
    const ready = recordMeaningfulUse(DEFAULT_RATING_STATE, 25);
    const rated = applyRatingAction(ready, "rate");
    expect(shouldShowRatingPrompt(rated)).toBe(false);
    expect(shouldShowRatingPrompt(recordMeaningfulUse(rated, 200))).toBe(false);

    const dismissed = applyRatingAction(ready, "never");
    expect(shouldShowRatingPrompt(dismissed)).toBe(false);
    expect(shouldShowRatingPrompt(recordMeaningfulUse(dismissed, 200))).toBe(false);
  });

  it("re-asks at most once more after 50 additional uses when snoozed", () => {
    let state = recordMeaningfulUse(DEFAULT_RATING_STATE, 20);
    expect(shouldShowRatingPrompt(state)).toBe(true);

    // First "Not now" -> snoozes until 20 + 50 = 70
    state = applyRatingAction(state, "later");
    expect(state.status).toBe("snoozed");
    expect(state.snoozeCount).toBe(1);
    expect(state.nextAskAt).toBe(20 + RATING_SNOOZE_DELTA);
    expect(shouldShowRatingPrompt(state)).toBe(false);

    state = recordMeaningfulUse(state, 49);
    expect(shouldShowRatingPrompt(state)).toBe(false);

    state = recordMeaningfulUse(state, 1);
    expect(state.uses).toBe(70);
    expect(shouldShowRatingPrompt(state)).toBe(true);

    // Second "Not now" -> never ask again
    state = applyRatingAction(state, "later");
    expect(state.status).toBe("dismissed");
    expect(shouldShowRatingPrompt(state)).toBe(false);
    expect(shouldShowRatingPrompt(recordMeaningfulUse(state, 500))).toBe(false);
  });

  it("normalizes invalid storage payloads safely", () => {
    expect(normalizeRatingState(null)).toEqual(DEFAULT_RATING_STATE);
    expect(normalizeRatingState({ uses: -5, status: "bogus", snoozeCount: "x" })).toEqual(DEFAULT_RATING_STATE);
    expect(normalizeRatingState({ uses: 42.9, status: "snoozed", snoozeCount: 1, nextAskAt: 70 })).toEqual({
      uses: 42,
      status: "snoozed",
      snoozeCount: 1,
      nextAskAt: 70,
    });
  });
});
