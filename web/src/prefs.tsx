import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_PREFERENCES,
  PREFS_LOCAL_KEY,
  PREFS_SYNCED_MESSAGE,
  PREFS_UPDATE_MESSAGE,
  normalizePreferences,
  type CurrencyCode,
  type Language,
  type Preferences,
} from "@token-counter/core";
import { copy } from "./copy";

interface PrefsValue {
  prefs: Preferences;
  synced: boolean;
  setLanguage: (language: Language) => void;
  setCurrency: (currency: CurrencyCode) => void;
}

const PrefsContext = createContext<PrefsValue | null>(null);

function readStored(): Preferences {
  try {
    return normalizePreferences(JSON.parse(localStorage.getItem(PREFS_LOCAL_KEY) || "null"));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);
  const [synced, setSynced] = useState(false);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; language?: string; currency?: string } | null;
      if (!data || data.type !== PREFS_SYNCED_MESSAGE) return;
      const current = prefsRef.current;
      if (data.language === current.language && data.currency === current.currency) setSynced(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    setPrefs(readStored());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(PREFS_LOCAL_KEY, JSON.stringify(prefs));
    document.documentElement.lang = prefs.language === "zh" ? "zh-CN" : "en";
    document.title = copy(prefs.language).documentTitle;
    window.postMessage(
      { type: PREFS_UPDATE_MESSAGE, language: prefs.language, currency: prefs.currency },
      window.location.origin,
    );
  }, [prefs, hydrated]);

  const value: PrefsValue = {
    prefs,
    synced,
    setLanguage: (language) => {
      setSynced(false);
      setPrefs((current) => ({ ...current, language }));
    },
    setCurrency: (currency) => {
      setSynced(false);
      setPrefs((current) => ({ ...current, currency }));
    },
  };

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsValue {
  const value = useContext(PrefsContext);
  if (!value) throw new Error("usePrefs outside provider");
  return value;
}
