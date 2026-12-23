import { TOGGLE_COMMAND, applyShortcutToggle, hostFromUrl } from "./floating/logic";
import { loadFloatingSettings, saveFloatingSettings } from "./floating/storage";
import { matchSite } from "./sites";
import { buildDeepSimplifyRequest, normalizeAiTrimMode, parseDeepSimplifyResponse, type AiTrimMode } from "@token-counter/core/ai";
import {
  API_ORIGIN,
  VERIFY_PAGE,
  normalizeAuthSession,
  normalizeSavings,
  type AuthSession,
} from "@token-counter/core/money";
import {
  FREE_MONTHLY_TRIM_LIMIT,
  PRICING_PAGE,
  consumeLocalQuota,
  currentTrimMonth,
  getQuotaStatus,
  type PlanTier,
} from "@token-counter/core/quota";
import {
  API_ORIGINS,
  AI_KEY,
  loadAiSettings,
  loadAuthSession,
  loadPendingSavings,
  loadPreferences,
  REMOTE_PRICING_TTL_MS,
  loadRemotePricingCache,
  loadTrimQuota,
  saveAuthSession,
  savePendingSavings,
  saveRemotePricingCache,
  recordLocalUsage,
  saveTrimQuota,
  loadSettings,
  SETTINGS_KEY,
} from "./storage";
import { VERIFIED_ON, applyRemotePricing, validateRemotePricing } from "@token-counter/core/pricing";

function scrub(secret: string, message: string): string {
  if (!secret) return message;
  return message.split(secret).join("***");
}

async function apiJson<T>(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`${API_ORIGIN}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

async function flushPendingSavings(session: AuthSession): Promise<AuthSession> {
  const pending = await loadPendingSavings();
  if (pending.tokensSaved <= 0 && pending.usdSaved <= 0 && pending.trimsCount <= 0) {
    return session;
  }
  const prefs = await loadPreferences();
  try {
    const res = await apiJson<{ ok?: boolean; savings?: unknown }>("/api/savings/record", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.sessionToken}` },
      body: JSON.stringify({
        tokensSaved: pending.tokensSaved,
        usdSaved: pending.usdSaved,
        trimsCount: pending.trimsCount,
        language: prefs.language,
        currency: prefs.currency,
      }),
    });
    if (res.status === 401) {
      await saveAuthSession(null);
      return session;
    }
    if (res.ok) {
      await savePendingSavings({ tokensSaved: 0, usdSaved: 0, trimsCount: 0 });
      const savings = normalizeSavings(res.data?.savings) ?? session.savings;
      const updated: AuthSession = { ...session, savings, updatedAt: Date.now() };
      await saveAuthSession(updated);
      return updated;
    }
  } catch {
    /* offline: keep pendingSavings for next flush */
  }
  return session;
}

async function recordSavingsDelta(tokensSaved: number, usdSaved: number, trimsCount: number): Promise<AuthSession | null> {
  const session = await loadAuthSession();
  if (!session) return null;

  const cleanTokens = Math.max(0, Math.round(Number(tokensSaved) || 0));
  const cleanUsd = Math.max(0, Number(usdSaved) || 0);
  const cleanTrims = Math.max(0, Math.round(Number(trimsCount) || 0));
  if (cleanTokens === 0 && cleanUsd === 0 && cleanTrims === 0) return session;

  // Optimistic local update
  const prev = session.savings ?? {
    monthKey: new Date().toISOString().slice(0, 7),
    monthTokens: 0,
    monthUsd: 0,
    monthTrims: 0,
    totalTokens: 0,
    totalUsd: 0,
    totalTrims: 0,
  };
  const optimistic: AuthSession = {
    ...session,
    savings: {
      ...prev,
      monthTokens: prev.monthTokens + cleanTokens,
      monthUsd: prev.monthUsd + cleanUsd,
      monthTrims: prev.monthTrims + cleanTrims,
      totalTokens: prev.totalTokens + cleanTokens,
      totalUsd: prev.totalUsd + cleanUsd,
      totalTrims: prev.totalTrims + cleanTrims,
    },
    updatedAt: Date.now(),
  };
  await saveAuthSession(optimistic);

  const pending = await loadPendingSavings();
  await savePendingSavings({
    tokensSaved: pending.tokensSaved + cleanTokens,
    usdSaved: pending.usdSaved + cleanUsd,
    trimsCount: pending.trimsCount + cleanTrims,
  });

  return await flushPendingSavings(optimistic);
}

async function syncRemotePricing(force = false): Promise<{ updatedAt: string; fetchedAt: number | null; isRemote: boolean }> {
  const cached = await loadRemotePricingCache();
  if (cached) {
    applyRemotePricing(cached.payload);
    if (!force && Date.now() - cached.fetchedAt < REMOTE_PRICING_TTL_MS) {
      return { updatedAt: cached.payload.updatedAt, fetchedAt: cached.fetchedAt, isRemote: true };
    }
  }
  try {
    const res = await apiJson<unknown>("/api/pricing", { method: "GET" });
    if (res.ok) {
      const valid = validateRemotePricing(res.data);
      if (valid) {
        applyRemotePricing(valid);
        const saved = await saveRemotePricingCache(valid);
        return { updatedAt: valid.updatedAt, fetchedAt: saved.fetchedAt, isRemote: true };
      }
    }
  } catch {
    /* offline: keep cached or bundled fallback */
  }
  if (cached) {
    return { updatedAt: cached.payload.updatedAt, fetchedAt: cached.fetchedAt, isRemote: true };
  }
  return { updatedAt: VERIFIED_ON, fetchedAt: null, isRemote: false };
}

const CONTEXT_MENU_ID = "tc-count-selection";

function isRestrictedTabUrl(url?: string): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  if (
    lower.startsWith("chrome://") ||
    lower.startsWith("edge://") ||
    lower.startsWith("about:") ||
    lower.startsWith("chrome-extension://") ||
    lower.startsWith("moz-extension://") ||
    lower.startsWith("view-source:")
  ) {
    return true;
  }
  if (
    lower.startsWith("https://chrome.google.com/webstore") ||
    lower.startsWith("https://chromewebstore.google.com") ||
    lower.startsWith("https://microsoftedge.microsoft.com/addons")
  ) {
    return true;
  }
  return false;
}

function registerSelectionContextMenu() {
  if (!chrome.contextMenus) return;
  try {
    chrome.contextMenus.removeAll(() => {
      void chrome.runtime.lastError;
      chrome.contextMenus.create(
        {
          id: CONTEXT_MENU_ID,
          title: "Count tokens & cost (Token Counter)",
          contexts: ["selection"],
        },
        () => {
          void chrome.runtime.lastError;
        },
      );
    });
  } catch {
    /* ignore */
  }
}

chrome.contextMenus?.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID) return;
  const selected = typeof info.selectionText === "string" ? info.selectionText.trim() : "";
  const tabId = tab?.id;
  if (!selected || typeof tabId !== "number" || isRestrictedTabUrl(tab?.url)) return;

  void Promise.all([loadPreferences(), loadRemotePricingCache()]).then(async ([prefs, pricingCache]) => {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["selection-overlay.js"],
      });
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (payload: { text: string; currency: string; language: string; remotePricing?: unknown }) => {
          const fn = (globalThis as unknown as { __tokenCounterShowSelection?: (p: unknown) => void })
            .__tokenCounterShowSelection;
          if (typeof fn === "function") fn(payload);
        },
        args: [
          {
            text: selected,
            currency: prefs.currency,
            language: prefs.language,
            remotePricing: pricingCache?.payload,
          },
        ],
      });
    } catch {
      /* restricted page or closed tab — fail silently */
    }
  });
});

chrome.runtime.onStartup?.addListener(() => {
  registerSelectionContextMenu();
  void syncRemotePricing(false);
});
chrome.runtime.onInstalled?.addListener(() => {
  registerSelectionContextMenu();
  void syncRemotePricing(true);
});
registerSelectionContextMenu();
void syncRemotePricing(false);

async function handleProAiTrim(prompt: string, language?: "en" | "zh", mode: AiTrimMode = "compact") {
  const clean = prompt.trim();
  if (!clean) return { ok: false, error: "empty_prompt" };
  if (clean.length > 24_000) return { ok: false, error: "prompt_too_long" };
  const session = await loadAuthSession();
  if (!session) {
    return { ok: false, unauthorized: true, error: "unauthorized", upgradeUrl: VERIFY_PAGE };
  }
  const cleanMode = normalizeAiTrimMode(mode);
  try {
    const res = await apiJson<{
      ok?: boolean;
      trimmed?: string;
      model?: string;
      mode?: string;
      used?: number;
      limit?: number | null;
      remaining?: number | null;
      plan?: "free" | "pro";
      trimMonth?: string;
      error?: string;
      upgradeUrl?: string;
    }>("/api/ai/trim", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.sessionToken}` },
      body: JSON.stringify({ prompt: clean, language, mode: cleanMode }),
    });
    if (res.status === 402 || res.data?.error === "quota_exceeded" || res.data?.error === "pro_required") {
      const month = res.data?.trimMonth || currentTrimMonth();
      const maxed = { trimMonth: month, trimCount: FREE_MONTHLY_TRIM_LIMIT };
      await saveTrimQuota(maxed);
      await saveAuthSession({
        ...session,
        plan: "free",
        isPro: false,
        trimsUsed: FREE_MONTHLY_TRIM_LIMIT,
        trimsRemaining: 0,
        trimMonth: month,
        updatedAt: Date.now(),
      });
      return {
        ok: false,
        quotaExceeded: true,
        error: res.data?.error || "quota_exceeded",
        used: FREE_MONTHLY_TRIM_LIMIT,
        limit: FREE_MONTHLY_TRIM_LIMIT,
        remaining: 0,
        plan: "free" as const,
        upgradeUrl: res.data?.upgradeUrl || PRICING_PAGE,
        status: getQuotaStatus("free", maxed),
      };
    }
    if (res.status === 401) {
      await saveAuthSession(null);
      return { ok: false, unauthorized: true, error: "unauthorized", upgradeUrl: VERIFY_PAGE };
    }
    if (res.ok && typeof res.data?.trimmed === "string" && res.data.trimmed.trim()) {
      const serverPlan: PlanTier = res.data.plan === "pro" ? "pro" : "free";
      const month = res.data.trimMonth || currentTrimMonth();
      const used = typeof res.data.used === "number" ? res.data.used : (session.trimsUsed ?? 0) + 1;
      const nextQuota = { trimMonth: month, trimCount: used };
      await saveTrimQuota(nextQuota);
      await saveAuthSession({
        ...session,
        plan: serverPlan,
        isPro: serverPlan === "pro",
        trimsUsed: used,
        trimsRemaining: serverPlan === "pro" ? null : Math.max(0, FREE_MONTHLY_TRIM_LIMIT - used),
        trimMonth: month,
        updatedAt: Date.now(),
      });
      return {
        ok: true,
        text: res.data.trimmed.trim(),
        model: res.data.model || "workers-ai",
        mode: normalizeAiTrimMode(res.data.mode ?? cleanMode),
        used,
        limit: serverPlan === "pro" ? null : FREE_MONTHLY_TRIM_LIMIT,
        remaining: serverPlan === "pro" ? null : Math.max(0, FREE_MONTHLY_TRIM_LIMIT - used),
        plan: serverPlan,
        status: getQuotaStatus(serverPlan, nextQuota),
      };
    }
    return { ok: false, error: res.data?.error || "ai_trim_failed" };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "network_error" };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "pricing-sync") {
    syncRemotePricing(Boolean(message.force))
      .then((info) => sendResponse({ ok: true, ...info }))
      .catch(() => sendResponse({ ok: true, updatedAt: VERIFIED_ON, fetchedAt: null, isRemote: false }));
    return true;
  }

  if (message?.type === "pro-ai-trim") {
    const prompt = typeof message.text === "string" ? message.text : "";
    const lang = message.language === "zh" ? "zh" : message.language === "en" ? "en" : undefined;
    const mode = normalizeAiTrimMode(message.mode);
    handleProAiTrim(prompt, lang, mode)
      .then((result) => sendResponse(result))
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "ai_trim_failed" }));
    return true;
  }

  if (message?.type === "usage-record") {
    recordLocalUsage({
      modelId: typeof message.modelId === "string" ? message.modelId : "unknown",
      tokens: Number(message.tokens) || 0,
      usd: Number(message.usd) || 0,
      tokensSaved: Number(message.tokensSaved) || 0,
      prompts: typeof message.prompts === "number" ? message.prompts : undefined,
    })
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message?.type === "ai-status") {
    loadAiSettings()
      .then((settings) => {
        sendResponse({
          ok: true,
          configured: settings.apiKey.trim().length > 0,
          provider: settings.provider,
          model: settings.model,
        });
      })
      .catch((error: unknown) => {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : "无法读取设置" });
      });
    return true;
  }

  if (message?.type === "open-verify") {
    chrome.tabs.create({ url: VERIFY_PAGE }).then(
      () => sendResponse({ ok: true }),
      (err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "failed" }),
    );
    return true;
  }

  if (message?.type === "open-pricing") {
    chrome.tabs.create({ url: PRICING_PAGE }).then(
      () => sendResponse({ ok: true }),
      (err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "failed" }),
    );
    return true;
  }

  if (message?.type === "trim-quota-status") {
    Promise.all([loadAuthSession(), loadTrimQuota()])
      .then(([session, localQuota]) => {
        const plan: PlanTier = session?.isPro ? "pro" : "free";
        const merged =
          session && typeof session.trimsUsed === "number" && session.trimMonth === localQuota.trimMonth
            ? { trimMonth: localQuota.trimMonth, trimCount: Math.max(localQuota.trimCount, session.trimsUsed) }
            : localQuota;
        sendResponse({ ok: true, status: getQuotaStatus(plan, merged) });
      })
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "failed" }));
    return true;
  }

  if (message?.type === "trim-consume") {
    Promise.all([loadAuthSession(), loadTrimQuota()])
      .then(async ([session, localQuota]) => {
        const plan: PlanTier = session?.isPro ? "pro" : "free";
        if (session) {
          try {
            const res = await apiJson<{
              ok?: boolean;
              allowed?: boolean;
              error?: string;
              plan?: "free" | "pro";
              isPro?: boolean;
              trimsUsed?: number;
              trimsRemaining?: number | null;
              trimMonth?: string;
              upgradeUrl?: string;
            }>("/api/trim/consume", {
              method: "POST",
              headers: { Authorization: `Bearer ${session.sessionToken}` },
            });
            if (res.status === 402 || res.data.allowed === false) {
              const month = res.data.trimMonth || currentTrimMonth();
              const maxed = { trimMonth: month, trimCount: FREE_MONTHLY_TRIM_LIMIT };
              await saveTrimQuota(maxed);
              await saveAuthSession({
                ...session,
                plan: "free",
                isPro: false,
                trimsUsed: FREE_MONTHLY_TRIM_LIMIT,
                trimsRemaining: 0,
                trimMonth: month,
                updatedAt: Date.now(),
              });
              sendResponse({
                ok: false,
                allowed: false,
                limitReached: true,
                upgradeUrl: res.data.upgradeUrl || PRICING_PAGE,
                status: getQuotaStatus("free", maxed),
              });
              return;
            }
            if (res.ok) {
              const serverPlan: PlanTier = res.data.isPro || res.data.plan === "pro" ? "pro" : "free";
              const month = res.data.trimMonth || currentTrimMonth();
              const used = typeof res.data.trimsUsed === "number" ? res.data.trimsUsed : localQuota.trimCount + 1;
              const nextQuota = { trimMonth: month, trimCount: used };
              await saveTrimQuota(nextQuota);
              await saveAuthSession({
                ...session,
                plan: serverPlan,
                isPro: serverPlan === "pro",
                trimsUsed: used,
                trimsRemaining: serverPlan === "pro" ? null : Math.max(0, FREE_MONTHLY_TRIM_LIMIT - used),
                trimMonth: month,
                updatedAt: Date.now(),
              });
              sendResponse({
                ok: true,
                allowed: true,
                status: getQuotaStatus(serverPlan, nextQuota),
              });
              return;
            }
          } catch {
            // Network offline: fall back to local quota tracking
          }
        }
        const localRes = consumeLocalQuota(plan, localQuota);
        await saveTrimQuota(localRes.next);
        if (!localRes.allowed) {
          sendResponse({
            ok: false,
            allowed: false,
            limitReached: true,
            upgradeUrl: PRICING_PAGE,
            status: localRes.status,
          });
          return;
        }
        sendResponse({ ok: true, allowed: true, status: localRes.status });
      })
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "failed" }));
    return true;
  }

  if (message?.type === "auth-request-code") {
    const email = typeof message.email === "string" ? message.email.trim() : "";
    loadPreferences()
      .then((prefs) =>
        apiJson<{ ok?: boolean; error?: string; retryAfterSec?: number }>("/api/auth/request-code", {
          method: "POST",
          body: JSON.stringify({ email, language: prefs.language, currency: prefs.currency }),
        }),
      )
      .then((res) => sendResponse({ ok: res.ok, status: res.status, ...res.data }))
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "network_error" }));
    return true;
  }

  if (message?.type === "auth-verify-code") {
    const email = typeof message.email === "string" ? message.email.trim() : "";
    const code = typeof message.code === "string" ? message.code.trim() : "";
    loadPreferences()
      .then((prefs) =>
        apiJson<{ ok?: boolean; error?: string; sessionToken?: string; email?: string; savings?: unknown }>("/api/auth/verify-code", {
          method: "POST",
          body: JSON.stringify({ email, code, language: prefs.language, currency: prefs.currency }),
        }),
      )
      .then(async (res) => {
        if (!res.ok || !res.data.sessionToken || !res.data.email) {
          sendResponse({ ok: false, status: res.status, error: res.data.error || "verify_failed" });
          return;
        }
        const session = normalizeAuthSession({
          ...res.data,
          email: res.data.email,
          sessionToken: res.data.sessionToken,
          savings: normalizeSavings(res.data.savings),
          updatedAt: Date.now(),
        })!;
        await saveAuthSession(session);
        if (typeof session.trimsUsed === "number") {
          await saveTrimQuota({
            trimMonth: session.trimMonth || currentTrimMonth(),
            trimCount: session.trimsUsed,
          });
        }
        const flushed = await flushPendingSavings(session);
        sendResponse({ ok: true, session: flushed });
      })
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "network_error" }));
    return true;
  }

  if (message?.type === "auth-refresh") {
    loadAuthSession()
      .then(async (session) => {
        if (!session) {
          sendResponse({ ok: true, session: null });
          return;
        }
        const flushed = await flushPendingSavings(session);
        const res = await apiJson<{ ok?: boolean; email?: string; savings?: unknown }>("/api/auth/me", {
          method: "GET",
          headers: { Authorization: `Bearer ${flushed.sessionToken}` },
        });
        if (res.status === 401) {
          await saveAuthSession(null);
          sendResponse({ ok: true, session: null });
          return;
        }
        if (res.ok && res.data.email) {
          const next = normalizeAuthSession({
            ...flushed,
            ...res.data,
            email: res.data.email,
            sessionToken: flushed.sessionToken,
            savings: normalizeSavings(res.data.savings) ?? flushed.savings,
            updatedAt: Date.now(),
          })!;
          await saveAuthSession(next);
          if (typeof next.trimsUsed === "number") {
            await saveTrimQuota({
              trimMonth: next.trimMonth || currentTrimMonth(),
              trimCount: next.trimsUsed,
            });
          }
          sendResponse({ ok: true, session: next });
          return;
        }
        sendResponse({ ok: true, session: flushed });
      })
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "network_error" }));
    return true;
  }

  if (message?.type === "auth-sign-out") {
    saveAuthSession(null)
      .then(() => sendResponse({ ok: true }))
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "failed" }));
    return true;
  }

  if (message?.type === "savings-record") {
    recordSavingsDelta(message.tokensSaved, message.usdSaved, message.trimsCount ?? 1)
      .then((session) => sendResponse({ ok: true, session }))
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "failed" }));
    return true;
  }

  if (message?.type === "reports-send-preview") {
    loadAuthSession()
      .then(async (session) => {
        if (!session) {
          sendResponse({ ok: false, error: "unauthorized" });
          return;
        }
        const res = await apiJson<{ ok?: boolean; error?: string; retryAfterSec?: number; emailId?: string }>("/api/reports/send-preview", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.sessionToken}` },
        });
        sendResponse({ ok: res.ok, status: res.status, ...res.data });
      })
      .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : "network_error" }));
    return true;
  }

  if (message?.type !== "ai-simplify") return undefined;

  const text = typeof message.text === "string" ? message.text : "";
  handleSimplify(text)
    .then((result) => sendResponse({ ok: true, text: result }))
    .catch((error: unknown) => {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : "AI 提炼失败" });
    });
  return true;
});

async function handleSimplify(text: string): Promise<string> {
  if (!text.trim()) throw new Error("提示词是空的");
  if (text.length > 200_000) throw new Error("提示词过长，请先在本地精简");
  const settings = await loadAiSettings();
  const apiKey = settings.apiKey.trim();
  if (!apiKey) throw new Error("未配置 API Key。请在工具栏弹窗里保存，密钥只留在本机。");
  const origin = API_ORIGINS[settings.provider];
  const granted = await chrome.permissions.contains({ origins: [origin] });
  if (!granted) throw new Error("还没有官方 API 的访问权限。请在弹窗里重新保存 API Key。");
  const request = buildDeepSimplifyRequest(settings.provider, settings.model, text, apiKey);
  let response: Response;
  try {
    response = await fetch(request.url, { ...request.init, signal: AbortSignal.timeout(45_000) });
  } catch (error) {
    throw new Error(scrub(apiKey, error instanceof Error ? error.message : "网络请求失败"));
  }
  const raw = await response.text();
  if (!response.ok) {
    let detail = `官方 API 返回 HTTP ${response.status}`;
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } | string };
      if (typeof parsed.error === "string" && parsed.error) detail = parsed.error;
      if (typeof parsed.error === "object" && parsed.error?.message) detail = parsed.error.message;
    } catch {
      /* keep status */
    }
    throw new Error(scrub(apiKey, detail));
  }
  try {
    return parseDeepSimplifyResponse(settings.provider, JSON.parse(raw));
  } catch (error) {
    throw new Error(scrub(apiKey, error instanceof Error ? error.message : "无法解析官方 API 响应"));
  }
}

void AI_KEY;

// ---- v1.2 all-site floating counter: shortcut + injection into already-open tabs ----

async function toggleFloatingForTab(tab?: chrome.tabs.Tab): Promise<void> {
  let target = tab;
  if (!target?.url) {
    const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    target = active ?? target;
  }
  const hostname = hostFromUrl(target?.url);
  if (!hostname) return;
  const site = matchSite(hostname);
  const [floating, siteSettings] = await Promise.all([loadFloatingSettings(), loadSettings()]);
  const siteEnabled = site ? siteSettings.enabled[site.id] : true;
  const result = applyShortcutToggle(floating, hostname, siteEnabled);
  await saveFloatingSettings(result.settings);
  if (site && result.siteEnabled !== siteEnabled) {
    await chrome.storage.sync.set({
      [SETTINGS_KEY]: { ...siteSettings, enabled: { ...siteSettings.enabled, [site.id]: result.siteEnabled } },
    });
  }
}

chrome.commands?.onCommand.addListener((command, tab) => {
  if (command !== TOGGLE_COMMAND) return;
  void toggleFloatingForTab(tab).catch(() => undefined);
});

/** Content scripts only auto-inject on navigation; push them into tabs that are already open. */
async function injectFloatingIntoOpenTabs(): Promise<void> {
  let tabs: chrome.tabs.Tab[] = [];
  try {
    tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  } catch {
    return;
  }
  for (const tab of tabs) {
    if (typeof tab.id !== "number") continue;
    const hostname = hostFromUrl(tab.url);
    if (!hostname) continue;
    const files = [matchSite(hostname) ? "content.js" : "floating.js"];
    if (hostname === "tokencounter.chuzoly.com") files.push("sync.js");
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files });
    } catch {
      /* restricted or discarded tab */
    }
  }
}

chrome.runtime.onInstalled?.addListener(() => {
  void injectFloatingIntoOpenTabs();
});
