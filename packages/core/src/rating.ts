export const RATING_STORAGE_KEY = "tokenCounterRatingPrompt";
export const RATING_INITIAL_THRESHOLD = 20;
export const RATING_SNOOZE_DELTA = 50;
export const RATING_MAX_SNOOZES = 1;
export const CWS_REVIEWS_URL =
  "https://chromewebstore.google.com/detail/token-counter/blaehpebfhndgahfflholaefjkbhacbj/reviews";

export type RatingPromptStatus = "pending" | "snoozed" | "rated" | "dismissed";
export type RatingPromptAction = "rate" | "later" | "never";

export interface RatingPromptState {
  uses: number;
  status: RatingPromptStatus;
  snoozeCount: number;
  nextAskAt: number;
}

export const DEFAULT_RATING_STATE: RatingPromptState = {
  uses: 0,
  status: "pending",
  snoozeCount: 0,
  nextAskAt: RATING_INITIAL_THRESHOLD,
};

export function normalizeRatingState(raw: unknown): RatingPromptState {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_RATING_STATE };
  const obj = raw as Record<string, unknown>;
  const uses = typeof obj.uses === "number" && Number.isFinite(obj.uses) && obj.uses >= 0 ? Math.floor(obj.uses) : 0;
  const snoozeCount =
    typeof obj.snoozeCount === "number" && Number.isFinite(obj.snoozeCount) && obj.snoozeCount >= 0
      ? Math.floor(obj.snoozeCount)
      : 0;
  const rawStatus = obj.status;
  const status: RatingPromptStatus =
    rawStatus === "pending" || rawStatus === "snoozed" || rawStatus === "rated" || rawStatus === "dismissed"
      ? rawStatus
      : "pending";
  const nextAskAt =
    typeof obj.nextAskAt === "number" && Number.isFinite(obj.nextAskAt) && obj.nextAskAt > 0
      ? Math.floor(obj.nextAskAt)
      : RATING_INITIAL_THRESHOLD;
  return { uses, status, snoozeCount, nextAskAt };
}

export function recordMeaningfulUse(state: RatingPromptState, count = 1): RatingPromptState {
  const delta = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (delta === 0) return state;
  return { ...state, uses: state.uses + delta };
}

export function shouldShowRatingPrompt(state: RatingPromptState): boolean {
  if (state.status === "rated" || state.status === "dismissed") return false;
  if (state.status === "snoozed" && state.snoozeCount > RATING_MAX_SNOOZES) return false;
  return state.uses >= state.nextAskAt;
}

export function applyRatingAction(state: RatingPromptState, action: RatingPromptAction): RatingPromptState {
  if (action === "rate") {
    return { ...state, status: "rated" };
  }
  if (action === "never") {
    return { ...state, status: "dismissed" };
  }
  // "later": re-ask at most once more after another RATING_SNOOZE_DELTA uses
  if (state.snoozeCount >= RATING_MAX_SNOOZES) {
    return { ...state, status: "dismissed", snoozeCount: state.snoozeCount + 1 };
  }
  return {
    ...state,
    status: "snoozed",
    snoozeCount: state.snoozeCount + 1,
    nextAskAt: state.uses + RATING_SNOOZE_DELTA,
  };
}
