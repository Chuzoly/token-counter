import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FLOATING_SETTINGS,
  applyShortcutToggle,
  clampPosition,
  hostFromUrl,
  isCountableField,
  isEnabledForHost,
  isSensitiveField,
  normalizeFloatingSettings,
  parsePosition,
  resolveFloatingView,
  setCollapsed,
  setGlobalEnabled,
  setSiteEnabled,
  type FieldDescriptor,
} from "./logic";

const here = path.dirname(fileURLToPath(import.meta.url));
const defaults = () => ({ ...DEFAULT_FLOATING_SETTINGS, disabledSites: [] as string[] });

describe("privacy field filtering", () => {
  const field = (f: Partial<FieldDescriptor> & { tagName: string }): FieldDescriptor => f;

  it("counts textareas, text-like inputs, contenteditable and role=textbox", () => {
    expect(isCountableField(field({ tagName: "textarea" }))).toBe(true);
    for (const type of ["text", "search", "email", "url", "tel", "TEXT", ""]) {
      expect(isCountableField(field({ tagName: "input", type }))).toBe(true);
    }
    expect(isCountableField(field({ tagName: "div", contentEditable: "true" }))).toBe(true);
    expect(isCountableField(field({ tagName: "div", contentEditable: "plaintext-only" }))).toBe(true);
    expect(isCountableField(field({ tagName: "div", role: "textbox" }))).toBe(true);
  });

  it("ignores non-text controls", () => {
    for (const type of ["checkbox", "radio", "file", "hidden", "submit", "number", "date", "range", "color"]) {
      expect(isCountableField(field({ tagName: "input", type }))).toBe(false);
    }
    expect(isCountableField(field({ tagName: "select" }))).toBe(false);
    expect(isCountableField(field({ tagName: "div" }))).toBe(false);
    expect(isCountableField(field({ tagName: "textarea", disabled: true }))).toBe(false);
  });

  it("never counts password inputs", () => {
    expect(isSensitiveField(field({ tagName: "input", type: "password" }))).toBe(true);
    expect(isCountableField(field({ tagName: "input", type: "PASSWORD" }))).toBe(false);
  });

  it("skips autocomplete password / cc-* / one-time-code", () => {
    for (const autocomplete of ["current-password", "new-password", "cc-number", "cc-csc", "section-x cc-exp", "one-time-code"]) {
      expect(isCountableField(field({ tagName: "input", type: "text", autocomplete }))).toBe(false);
    }
    expect(isCountableField(field({ tagName: "input", type: "text", autocomplete: "email" }))).toBe(true);
  });

  it("skips sensitive name / id / aria-label / placeholder patterns", () => {
    const sensitive: Partial<FieldDescriptor>[] = [
      { name: "password" },
      { id: "user_passwd" },
      { name: "cardCvv" },
      { id: "cvc" },
      { name: "cardnumber" },
      { id: "card-number" },
      { ariaLabel: "Card Number" },
      { name: "otp" },
      { placeholder: "Enter OTP" },
      { name: "pin" },
      { id: "pinCode" },
      { ariaLabel: "PIN" },
    ];
    for (const extra of sensitive) {
      expect(isCountableField(field({ tagName: "input", type: "text", ...extra })), JSON.stringify(extra)).toBe(false);
      expect(isCountableField(field({ tagName: "textarea", ...extra })), JSON.stringify(extra)).toBe(false);
    }
  });

  it("does not over-match ordinary words containing sensitive substrings", () => {
    for (const name of ["shipping", "opinion", "spinner", "pinned_post", "q", "search", "message"]) {
      expect(isCountableField(field({ tagName: "input", type: "text", name })), name).toBe(true);
    }
  });
});

describe("visibility state logic", () => {
  it("defaults to enabled everywhere, expanded", () => {
    expect(normalizeFloatingSettings(undefined)).toEqual(DEFAULT_FLOATING_SETTINGS);
    expect(resolveFloatingView({ settings: defaults(), hostname: "example.com", typing: false })).toBe("idle");
  });

  it("normalizes stored values and dedupes hostnames", () => {
    const s = normalizeFloatingSettings({ globalEnabled: false, disabledSites: ["A.com", "a.com", 3, ""], collapsed: "yes" });
    expect(s).toEqual({ globalEnabled: false, disabledSites: ["a.com"], collapsed: false, model: DEFAULT_FLOATING_SETTINGS.model });
  });

  it("shows active while typing in a countable field", () => {
    expect(resolveFloatingView({ settings: defaults(), hostname: "example.com", typing: true })).toBe("active");
  });

  it("hides when global is off, even if the site is enabled", () => {
    const s = setGlobalEnabled(defaults(), false);
    expect(resolveFloatingView({ settings: s, hostname: "example.com", typing: true })).toBe("hidden");
  });

  it("hides only on disabled sites (hide on this site)", () => {
    const s = setSiteEnabled(defaults(), "Example.com", false);
    expect(s.disabledSites).toEqual(["example.com"]);
    expect(resolveFloatingView({ settings: s, hostname: "example.com", typing: false })).toBe("hidden");
    expect(resolveFloatingView({ settings: s, hostname: "other.com", typing: false })).toBe("idle");
    const back = setSiteEnabled(s, "example.com", true);
    expect(back.disabledSites).toEqual([]);
  });

  it("shows the edge tab when collapsed", () => {
    const s = setCollapsed(defaults(), true);
    expect(resolveFloatingView({ settings: s, hostname: "example.com", typing: true })).toBe("tab");
    expect(resolveFloatingView({ settings: setGlobalEnabled(s, false), hostname: "example.com", typing: true })).toBe("hidden");
  });

  it("respects the existing per-AI-site switch", () => {
    expect(isEnabledForHost(defaults(), "chatgpt.com", false)).toBe(false);
    expect(resolveFloatingView({ settings: defaults(), hostname: "chatgpt.com", siteEnabled: false, typing: true })).toBe("hidden");
  });
});

describe("shortcut toggle (Alt+Shift+T)", () => {
  it("hides on the current site when visible", () => {
    const r = applyShortcutToggle(defaults(), "example.com");
    expect(r.shown).toBe(false);
    expect(r.settings.disabledSites).toEqual(["example.com"]);
    expect(r.settings.globalEnabled).toBe(true);
  });

  it("re-enables a site that was hidden on this site", () => {
    const hidden = applyShortcutToggle(defaults(), "example.com").settings;
    const r = applyShortcutToggle(hidden, "example.com");
    expect(r.shown).toBe(true);
    expect(isEnabledForHost(r.settings, "example.com")).toBe(true);
  });

  it("turns the counter back on everywhere when global is off", () => {
    const off = setSiteEnabled(setGlobalEnabled(defaults(), false), "example.com", false);
    const r = applyShortcutToggle(off, "example.com");
    expect(r.shown).toBe(true);
    expect(r.settings.globalEnabled).toBe(true);
    expect(r.settings.disabledSites).toEqual([]);
  });

  it("expands a collapsed edge tab instead of hiding", () => {
    const r = applyShortcutToggle(setCollapsed(defaults(), true), "example.com");
    expect(r.shown).toBe(true);
    expect(r.settings.collapsed).toBe(false);
    expect(r.settings.disabledSites).toEqual([]);
  });

  it("re-enables an AI site disabled through its legacy switch", () => {
    const r = applyShortcutToggle(defaults(), "claude.ai", false);
    expect(r.shown).toBe(true);
    expect(r.siteEnabled).toBe(true);
  });
});

describe("position + manifest", () => {
  it("clamps dragged positions inside the viewport", () => {
    const vp = { width: 1000, height: 800 };
    const size = { width: 200, height: 30 };
    expect(clampPosition({ left: -50, top: 5000 }, vp, size)).toEqual({ left: 8, top: 762 });
    expect(clampPosition({ left: 300, top: 200 }, vp, size)).toEqual({ left: 300, top: 200 });
    expect(clampPosition({ left: Number.NaN, top: 10 }, vp, size).left).toBe(792);
    expect(parsePosition({ left: 1, top: "2" })).toBeNull();
    expect(parsePosition({ left: 1, top: 2 })).toEqual({ left: 1, top: 2 });
  });

  it("extracts hostnames only from http(s) tabs", () => {
    expect(hostFromUrl("https://Example.com/path?q=1")).toBe("example.com");
    expect(hostFromUrl("chrome://extensions")).toBeNull();
    expect(hostFromUrl(undefined)).toBeNull();
  });

  it("declares v1.2.0 with all-site content script, kept sync.js and the toggle command", () => {
    const manifest = JSON.parse(readFileSync(path.join(here, "../../public/manifest.json"), "utf8"));
    expect(manifest.version).toBe("1.2.0");
    expect(manifest.host_permissions).toContain("<all_urls>");
    const floating = manifest.content_scripts.find((cs: { js: string[] }) => cs.js.includes("floating.js"));
    expect(floating.matches).toEqual(["http://*/*", "https://*/*"]);
    const sync = manifest.content_scripts.find((cs: { js: string[] }) => cs.js.includes("sync.js"));
    expect(sync.matches).toEqual(["https://tokencounter.chuzoly.com/*"]);
    expect(manifest.commands["toggle-floating"].suggested_key).toEqual({ default: "Alt+Shift+T", mac: "Alt+Shift+T" });
  });
});
