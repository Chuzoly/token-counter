import {
  AUTH_STORAGE_KEY,
  AUTH_SYNCED_MESSAGE,
  AUTH_UPDATE_MESSAGE,
  PREFS_STORAGE_KEY,
  PREFS_SYNCED_MESSAGE,
  PREFS_UPDATE_MESSAGE,
  isPreferencesPayload,
  normalizeAuthSession,
} from "@token-counter/core/money";

function publishPrefs(language: "en" | "zh", currency: string) {
  const preferences = { language, currency };
  chrome.storage.sync.set({ [PREFS_STORAGE_KEY]: preferences }, () => {
    window.postMessage(
      { type: PREFS_SYNCED_MESSAGE, language, currency },
      window.location.origin,
    );
  });
}

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== window.location.origin) return;
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === PREFS_UPDATE_MESSAGE && isPreferencesPayload(data)) {
    publishPrefs(data.language, data.currency);
    return;
  }

  if (data.type === AUTH_UPDATE_MESSAGE) {
    if (data.signedOut === true) {
      chrome.storage.local.remove(AUTH_STORAGE_KEY, () => {
        window.postMessage({ type: AUTH_SYNCED_MESSAGE, signedOut: true }, window.location.origin);
      });
      return;
    }
    const session = normalizeAuthSession(data);
    if (!session) return;
    chrome.storage.local.set({ [AUTH_STORAGE_KEY]: { ...session, updatedAt: Date.now() } }, () => {
      window.postMessage({ type: AUTH_SYNCED_MESSAGE, email: session.email }, window.location.origin);
    });
  }
});
