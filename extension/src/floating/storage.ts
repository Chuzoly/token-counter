import { FLOATING_KEY, normalizeFloatingSettings, type FloatingSettings } from "./logic";

export async function loadFloatingSettings(): Promise<FloatingSettings> {
  try {
    const stored = await chrome.storage.local.get(FLOATING_KEY);
    return normalizeFloatingSettings(stored[FLOATING_KEY]);
  } catch {
    return normalizeFloatingSettings(undefined);
  }
}

export async function saveFloatingSettings(settings: FloatingSettings): Promise<FloatingSettings> {
  const clean = normalizeFloatingSettings(settings);
  await chrome.storage.local.set({ [FLOATING_KEY]: clean });
  return clean;
}

/** Read-modify-write helper so concurrent toggles don't clobber each other badly. */
export async function updateFloatingSettings(
  mutate: (current: FloatingSettings) => FloatingSettings,
): Promise<FloatingSettings> {
  const current = await loadFloatingSettings();
  return saveFloatingSettings(mutate(current));
}
