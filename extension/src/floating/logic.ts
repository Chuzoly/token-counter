/**
 * Pure logic for the all-site floating Token Counter (v1.2).
 * Kept free of DOM / chrome APIs so it can be unit tested in node.
 */

export const FLOATING_KEY = "tokenCounterFloating";
export const FLOATING_POSITION_KEY = "tokenCounterFloatingPosition";
export const TOGGLE_COMMAND = "toggle-floating";
export const COUNT_DEBOUNCE_MS = 80;
export const IDLE_DELAY_MS = 3000;
export const VIEWPORT_EDGE = 8;

export interface FloatingSettings {
  /** Master switch for the counter on every site. */
  globalEnabled: boolean;
  /** Hostnames (lowercase) where the counter is hidden. */
  disabledSites: string[];
  /** Minimized into a slim edge tab. */
  collapsed: boolean;
  /** Model used to price text on non-AI websites. */
  model: string;
}

export const DEFAULT_FLOATING_MODEL = "gpt-6.3-astra";

export const DEFAULT_FLOATING_SETTINGS: FloatingSettings = {
  globalEnabled: true,
  disabledSites: [],
  collapsed: false,
  model: DEFAULT_FLOATING_MODEL,
};

const MAX_DISABLED_SITES = 2000;

export function normalizeHost(hostname: string | null | undefined): string {
  return (hostname ?? "").trim().toLowerCase();
}

export function normalizeFloatingSettings(value: unknown): FloatingSettings {
  const raw = (value ?? {}) as Partial<Record<keyof FloatingSettings, unknown>>;
  const disabled: string[] = [];
  if (Array.isArray(raw.disabledSites)) {
    for (const item of raw.disabledSites) {
      if (typeof item !== "string") continue;
      const host = normalizeHost(item);
      if (host && !disabled.includes(host)) disabled.push(host);
      if (disabled.length >= MAX_DISABLED_SITES) break;
    }
  }
  return {
    globalEnabled: typeof raw.globalEnabled === "boolean" ? raw.globalEnabled : true,
    disabledSites: disabled,
    collapsed: typeof raw.collapsed === "boolean" ? raw.collapsed : false,
    model: typeof raw.model === "string" && raw.model ? raw.model : DEFAULT_FLOATING_MODEL,
  };
}

export function isSiteDisabled(settings: FloatingSettings, hostname: string): boolean {
  return settings.disabledSites.includes(normalizeHost(hostname));
}

/** True when the counter is allowed to appear on this host (ignores collapsed state). */
export function isEnabledForHost(settings: FloatingSettings, hostname: string, siteEnabled = true): boolean {
  return settings.globalEnabled && siteEnabled && !isSiteDisabled(settings, hostname);
}

export type FloatingView = "hidden" | "tab" | "idle" | "active";

export function resolveFloatingView(options: {
  settings: FloatingSettings;
  hostname: string;
  /** Existing per-AI-site switch (settings.enabled[siteId]); true on other sites. */
  siteEnabled?: boolean;
  /** A countable, non-sensitive field is focused / was just typed in. */
  typing: boolean;
}): FloatingView {
  if (!isEnabledForHost(options.settings, options.hostname, options.siteEnabled ?? true)) return "hidden";
  if (options.settings.collapsed) return "tab";
  return options.typing ? "active" : "idle";
}

export function setGlobalEnabled(settings: FloatingSettings, enabled: boolean): FloatingSettings {
  return { ...settings, globalEnabled: enabled };
}

export function setSiteEnabled(settings: FloatingSettings, hostname: string, enabled: boolean): FloatingSettings {
  const host = normalizeHost(hostname);
  if (!host) return { ...settings };
  const without = settings.disabledSites.filter((item) => item !== host);
  return { ...settings, disabledSites: enabled ? without : [...without, host] };
}

export function setCollapsed(settings: FloatingSettings, collapsed: boolean): FloatingSettings {
  return { ...settings, collapsed };
}

/**
 * Keyboard shortcut (Alt+Shift+T):
 * - hidden (global off, site disabled, or AI-site switch off) -> turn everything needed back on and un-collapse.
 * - visible but collapsed to the edge tab -> expand.
 * - visible -> hide on this site only (other sites keep working).
 */
export function applyShortcutToggle(
  settings: FloatingSettings,
  hostname: string,
  siteEnabled = true,
): { settings: FloatingSettings; siteEnabled: boolean; shown: boolean } {
  if (!isEnabledForHost(settings, hostname, siteEnabled)) {
    const next = setSiteEnabled({ ...settings, globalEnabled: true, collapsed: false }, hostname, true);
    return { settings: next, siteEnabled: true, shown: true };
  }
  if (settings.collapsed) {
    return { settings: { ...settings, collapsed: false }, siteEnabled, shown: true };
  }
  return { settings: setSiteEnabled(settings, hostname, false), siteEnabled, shown: false };
}

export interface FieldDescriptor {
  tagName: string;
  type?: string | null;
  autocomplete?: string | null;
  name?: string | null;
  id?: string | null;
  ariaLabel?: string | null;
  placeholder?: string | null;
  role?: string | null;
  contentEditable?: string | null;
  readOnly?: boolean;
  disabled?: boolean;
}

const TEXT_INPUT_TYPES = new Set(["", "text", "search", "email", "url", "tel"]);
const SENSITIVE_AUTOCOMPLETE = ["password", "cc-", "one-time-code"];
const SENSITIVE_WORDS = new Set([
  "password",
  "passwords",
  "passwd",
  "pwd",
  "cvv",
  "cvc",
  "cvv2",
  "cvc2",
  "otp",
  "pin",
  "passcode",
  "cardnumber",
  "cardno",
]);

function words(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Password, payment-card and one-time-code fields must never be read. */
export function isSensitiveField(field: FieldDescriptor): boolean {
  const type = (field.type ?? "").toLowerCase();
  if (field.tagName.toLowerCase() === "input" && type === "password") return true;
  const autocomplete = (field.autocomplete ?? "").toLowerCase();
  if (SENSITIVE_AUTOCOMPLETE.some((token) => autocomplete.includes(token))) return true;
  for (const value of [field.name, field.id, field.ariaLabel, field.placeholder]) {
    if (!value) continue;
    const parts = words(value);
    if (parts.some((part) => SENSITIVE_WORDS.has(part))) return true;
    const joined = parts.join("");
    if (joined.includes("password") || joined.includes("passwd") || joined.includes("cardnumber") || joined.includes("onetime")) {
      return true;
    }
  }
  return false;
}

/** True for fields whose text the floating counter may count. */
export function isCountableField(field: FieldDescriptor): boolean {
  if (field.disabled) return false;
  if (isSensitiveField(field)) return false;
  const tag = field.tagName.toLowerCase();
  if (tag === "select") return false;
  if (tag === "textarea") return true;
  if (tag === "input") return TEXT_INPUT_TYPES.has((field.type ?? "").toLowerCase());
  if (field.contentEditable != null) {
    const editable = field.contentEditable.toLowerCase();
    if (editable === "true" || editable === "plaintext-only" || editable === "") return true;
  }
  if ((field.role ?? "").toLowerCase() === "textbox") return true;
  return false;
}

export interface Point {
  left: number;
  top: number;
}

export function clampPosition(
  pos: Point,
  viewport: { width: number; height: number },
  size: { width: number; height: number },
  edge = VIEWPORT_EDGE,
): Point {
  const maxLeft = Math.max(edge, viewport.width - size.width - edge);
  const maxTop = Math.max(edge, viewport.height - size.height - edge);
  const finite = (n: number, fallback: number) => (Number.isFinite(n) ? n : fallback);
  return {
    left: Math.round(Math.min(Math.max(edge, finite(pos.left, maxLeft)), maxLeft)),
    top: Math.round(Math.min(Math.max(edge, finite(pos.top, maxTop)), maxTop)),
  };
}

export function parsePosition(value: unknown): Point | null {
  const raw = value as Partial<Point> | null | undefined;
  if (!raw || typeof raw.left !== "number" || typeof raw.top !== "number") return null;
  if (!Number.isFinite(raw.left) || !Number.isFinite(raw.top)) return null;
  return { left: raw.left, top: raw.top };
}

/** Hostname of a tab URL if it is an http(s) page, otherwise null. */
export function hostFromUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return normalizeHost(parsed.hostname) || null;
  } catch {
    return null;
  }
}
