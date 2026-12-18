import { formatMoney, formatTokens } from "@token-counter/core/format";
import { DEFAULT_PREFERENCES, type AuthSession, type Language, type Preferences } from "@token-counter/core/money";
import { PROVIDER_LABELS, VERIFIED_ON, getModel, getPricingUpdatedAt, type Provider } from "@token-counter/core/pricing";
import "../popup/popup.css";
import { FREE_MONTHLY_TRIM_LIMIT, PRICING_PAGE, getQuotaStatus, type QuotaStatus } from "@token-counter/core/quota";
import { DEFAULT_THRESHOLD_SETTINGS, formatUsageCsv, summarizeUsage, type ThresholdSettings, type UsageStore } from "@token-counter/core/usage";
import { SITES } from "../sites";
import { PREFS_PAGE, uiCopy } from "../ui-copy";
import {
  AI_KEY,
  API_ORIGINS,
  AUTH_KEY,
  DEFAULT_AI,
  loadAiSettings,
  loadAuthSession,
  loadPreferences,
  loadSettings,
  initRemotePricing,
  loadTrimQuota,
  THRESHOLD_KEY,
  TRIM_QUOTA_KEY,
  USAGE_KEY,
  loadThresholdSettings,
  loadUsageStore,
  modelsForSite,
  saveThresholdSettings,
  saveAiSettings,
  saveSettings,
  type AiSettings,
  type Settings,
} from "../storage";

const app = document.querySelector<HTMLElement>("#app")!;

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function option(value: string, label: string, selected: string): string {
  return `<option value="${value}"${value === selected ? " selected" : ""}>${label}</option>`;
}

function modelOptions(siteId: (typeof SITES)[number]["id"], selected: string): string {
  const models = modelsForSite(siteId);
  if (siteId !== "grok") {
    return models.map((model) => option(model.id, model.name, selected)).join("");
  }
  return (["openai", "anthropic", "google"] as const)
    .map((provider) => {
      const group = models
        .filter((model) => model.provider === provider)
        .map((model) => option(model.id, model.name, selected))
        .join("");
      return `<optgroup label="${PROVIDER_LABELS[provider]}">${group}</optgroup>`;
    })
    .join("");
}

function authCopy(lang: Language) {
  if (lang === "zh") {
    return {
      gateTitle: "验证邮箱以启用 Token Counter",
      gateNote: "输入邮箱获取 6 位验证码。我们将每月自动发送一次省钱报告，汇总你省下的 token 与费用。",
      emailPh: "you@example.com",
      sendCode: "发送验证码",
      sending: "发送中…",
      codePh: "6 位验证码",
      verifyBtn: "验证并启用",
      verifying: "验证中…",
      changeEmail: "更换邮箱",
      codeSent: "验证码已发送，请查收邮箱（10 分钟内有效）。",
      privacy: "仅同步节省的 token 与费用数字，从不上传任何提示词原文。",
      monthSaved: "本月已省",
      totalSaved: "累计总节省",
      trimsUnit: "次精简",
      sendPreview: "发送月报预览邮件",
      sendingPreview: "发送中…",
      previewSent: "月报预览已发往你的邮箱 ✓",
      signOut: "退出",
      errInvalidEmail: "请输入有效的邮箱地址。",
      errInvalidCode: "验证码不正确，请重新输入。",
      errExpired: "验证码已过期，请重新发送。",
      errRateLimit: "发送太频繁，请稍后再试。",
      errGeneric: "操作失败，请检查网络后重试。",
    };
  }
  return {
    gateTitle: "Verify your email to activate Token Counter",
    gateNote: "Enter your email for a 6-digit code. We'll send a monthly summary of the tokens and money you saved.",
    emailPh: "you@example.com",
    sendCode: "Send verification code",
    sending: "Sending…",
    codePh: "6-digit code",
    verifyBtn: "Verify & Activate",
    verifying: "Verifying…",
    changeEmail: "Change email",
    codeSent: "Code sent! Check your inbox (valid for 10 minutes).",
    privacy: "Only aggregate token & cost savings are synced — your prompts are never uploaded.",
    monthSaved: "This month saved",
    totalSaved: "All-time saved",
    trimsUnit: "trims",
    sendPreview: "Send preview report",
    sendingPreview: "Sending…",
    previewSent: "Preview report sent to your inbox ✓",
    signOut: "Sign out",
    errInvalidEmail: "Please enter a valid email address.",
    errInvalidCode: "Incorrect verification code. Please try again.",
    errExpired: "Code expired. Please request a new one.",
    errRateLimit: "Too many requests. Please wait a moment.",
    errGeneric: "Something went wrong. Please try again.",
  };
}

function errorText(code: string | undefined, lang: Language): string {
  const c = authCopy(lang);
  if (code === "invalid_email") return c.errInvalidEmail;
  if (code === "invalid_code") return c.errInvalidCode;
  if (code === "code_expired") return c.errExpired;
  if (code === "rate_limited" || code === "too_many_attempts") return c.errRateLimit;
  return c.errGeneric;
}

interface AuthUiState {
  step: "email" | "code";
  email: string;
  busy: boolean;
  message: string;
  isError: boolean;
}

let currentPrefs: Preferences = DEFAULT_PREFERENCES;
let currentSettings: Settings;
let currentAi: AiSettings;
let currentAuth: AuthSession | null = null;
let currentQuota: QuotaStatus = getQuotaStatus("free", null);
let currentThreshold: ThresholdSettings = { ...DEFAULT_THRESHOLD_SETTINGS };
let currentUsage: UsageStore = { days: {} };
let statsRange: 7 | 30 = 7;
let thresholdStatus = "";
let aiStatus = "";
let previewStatus = "";
let previewError = false;
let previewBusy = false;
let authUi: AuthUiState = { step: "email", email: "", busy: false, message: "", isError: false };

function renderGate() {
  const copy = uiCopy(currentPrefs.language);
  const ac = authCopy(currentPrefs.language);
  app.innerHTML = `
    <main>
      <header>
        <img src="./icons/icon128.png" width="36" height="36" alt="" />
        <div>
          <h1>Token Counter</h1>
          <p>${copy.pricingSynced(getPricingUpdatedAt())}</p>
        </div>
      </header>
      <section>
        <h2>${ac.gateTitle}</h2>
        <p class="note" style="margin-bottom:10px">${ac.gateNote}</p>
        <div class="auth-form">
          ${authUi.step === "email"
            ? `<input id="auth-email" type="email" autocomplete="email" placeholder="${ac.emailPh}" value="${esc(authUi.email)}" ${authUi.busy ? "disabled" : ""} />
               <button id="auth-send" type="button" ${authUi.busy ? "disabled" : ""}>${authUi.busy ? ac.sending : ac.sendCode}</button>`
            : `<p class="note"><strong>${esc(authUi.email)}</strong></p>
               <input id="auth-code" class="code-input" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" ${authUi.busy ? "disabled" : ""} />
               <div class="auth-actions">
                 <button id="auth-verify" type="button" ${authUi.busy ? "disabled" : ""}>${authUi.busy ? ac.verifying : ac.verifyBtn}</button>
                 <button id="auth-back" class="ghost" type="button" ${authUi.busy ? "disabled" : ""}>${ac.changeEmail}</button>
               </div>`
          }
          ${authUi.message ? `<p class="auth-msg ${authUi.isError ? "err" : "ok"}">${esc(authUi.message)}</p>` : ""}
        </div>
        <p class="note">${ac.privacy}</p>
      </section>
      <section class="stats-card" id="usage-stats">
        <div class="stats-head">
          <h2>${currentPrefs.language === "zh" ? "使用与消费统计（本地）" : "Usage & Spend Stats (Local)"}</h2>
          <div class="stats-tabs">
            <button class="tab-btn ${statsRange === 7 ? "active" : ""}" data-range="7" type="button">7D</button>
            <button class="tab-btn ${statsRange === 30 ? "active" : ""}" data-range="30" type="button">${currentQuota.isPro ? "30D" : "🔒 30D"}</button>
          </div>
        </div>
        ${(() => {
          const zh = currentPrefs.language === "zh";
          const activeDays = currentQuota.isPro ? statsRange : 7;
          const summary = summarizeUsage(currentUsage, activeDays);
          const maxTokens = Math.max(1, ...summary.daily.map((d) => d.tokens));
          const chartPoints = activeDays === 7 ? summary.daily : summary.daily.slice(-14);
          const bars = chartPoints
            .map((pt) => {
              const h = pt.tokens > 0 ? Math.max(8, Math.round((pt.tokens / maxTokens) * 100)) : 3;
              return `<div class="bar-col" title="${pt.date}: ${formatTokens(pt.tokens)} tokens · ${formatMoney(pt.usd, currentPrefs.currency)}"><div class="bar-fill ${pt.tokens > 0 ? "has" : ""}" style="height:${h}%"></div><span>${pt.date.slice(8)}</span></div>`;
            })
            .join("");
          const modelRows = currentQuota.isPro && summary.byModel.length > 0
            ? `<div class="model-breakdown"><h3>${zh ? "按模型消费分布" : "Spend by Model"}</h3>${summary.byModel
                .slice(0, 6)
                .map((row) => `<div class="mb-row"><span>${esc(getModel(row.modelId)?.name ?? row.modelId)}</span><b>${formatTokens(row.tokens)} tok · ${formatMoney(row.usd, currentPrefs.currency)}</b></div>`)
                .join("")}</div>`
            : "";
          const proLock = !currentQuota.isPro
            ? `<div class="pro-lock-card"><span>${zh ? "Pro 解锁 30 天趋势、按模型分布与 CSV 导出" : "Unlock 30-day trend, per-model breakdown & CSV export with Pro"}</span><a class="upgrade-link" href="${PRICING_PAGE}" target="_blank" rel="noopener">${zh ? "升级 Pro ↗" : "Upgrade ↗"}</a></div>`
            : `<div class="stats-export-row"><button id="export-usage-csv" class="ghost sm" type="button">${zh ? "导出 CSV" : "Export CSV"}</button></div>`;
          return `
            <div class="usage-kpis">
              <div class="kpi"><span>${zh ? "输入 Tokens" : "Tokens"}</span><b>${formatTokens(summary.totalTokens)}</b></div>
              <div class="kpi"><span>${zh ? "估算开销" : "Est. Spend"}</span><b>${formatMoney(summary.totalUsd, currentPrefs.currency)}</b></div>
              <div class="kpi"><span>${zh ? "精简已省" : "Trim Saved"}</span><b>${formatTokens(summary.totalTokensSaved)}</b></div>
            </div>
            <div class="mini-chart" aria-label="Daily token usage">${bars}</div>
            ${modelRows}
            ${proLock}
          `;
        })()}
      </section>
      <section class="threshold-card" id="threshold-card">
        <h2>${currentPrefs.language === "zh" ? "单条输入 Token 阈值预警" : "Single-Prompt Token Alert"}</h2>
        <div class="threshold-row">
          <label class="toggle"><input id="threshold-enabled" type="checkbox" ${currentThreshold.enabled ? "checked" : ""} /> ${currentPrefs.language === "zh" ? "超出阈值时胶囊变色提醒" : "Highlight pill when input exceeds"}</label>
          <div class="threshold-input-row">
            <input id="threshold-value" type="number" min="100" max="1000000" step="100" value="${currentThreshold.threshold}" />
            <span>tokens</span>
            <button id="save-threshold" class="sm" type="button">${currentPrefs.language === "zh" ? "保存" : "Save"}</button>
          </div>
          ${thresholdStatus ? `<p class="note">${esc(thresholdStatus)}</p>` : ""}
        </div>
      </section>
      <section class="prefs">
        <p class="note">${copy.prefsLine(currentPrefs.currency)}</p>
        <a class="prefs-link" href="${PREFS_PAGE}" target="_blank" rel="noreferrer">${copy.changePrefs}</a>
      </section>
    </main>
  `;

  if (authUi.step === "email") {
    const emailInput = app.querySelector<HTMLInputElement>("#auth-email")!;
    const sendBtn = app.querySelector<HTMLButtonElement>("#auth-send")!;
    const submitEmail = () => {
      const email = emailInput.value.trim();
      authUi = { ...authUi, email, busy: true, message: "", isError: false };
      renderAll();
      chrome.runtime.sendMessage({ type: "auth-request-code", email }, (res) => {
        if (chrome.runtime.lastError || !res?.ok) {
          authUi = { ...authUi, busy: false, message: errorText(res?.error, currentPrefs.language), isError: true };
          renderAll();
          return;
        }
        authUi = { step: "code", email, busy: false, message: ac.codeSent, isError: false };
        renderAll();
      });
    };
    sendBtn.addEventListener("click", submitEmail);
    emailInput.addEventListener("keydown", (e) => { if (e.key === "Enter") submitEmail(); });
  } else {
    const codeInput = app.querySelector<HTMLInputElement>("#auth-code")!;
    const verifyBtn = app.querySelector<HTMLButtonElement>("#auth-verify")!;
    const backBtn = app.querySelector<HTMLButtonElement>("#auth-back")!;
    codeInput.focus();
    const submitCode = () => {
      const code = codeInput.value.trim();
      authUi = { ...authUi, busy: true, message: "", isError: false };
      renderAll();
      chrome.runtime.sendMessage({ type: "auth-verify-code", email: authUi.email, code }, (res) => {
        if (chrome.runtime.lastError || !res?.ok || !res.session) {
          authUi = { ...authUi, busy: false, message: errorText(res?.error, currentPrefs.language), isError: true };
          renderAll();
          return;
        }
        currentAuth = res.session as AuthSession;
        authUi = { step: "email", email: "", busy: false, message: "", isError: false };
        renderAll();
      });
    };
    verifyBtn.addEventListener("click", submitCode);
    codeInput.addEventListener("keydown", (e) => { if (e.key === "Enter") submitCode(); });
    backBtn.addEventListener("click", () => {
      authUi = { step: "email", email: authUi.email, busy: false, message: "", isError: false };
      renderAll();
    });
  }
}

function renderDashboard() {
  const copy = uiCopy(currentPrefs.language);
  const ac = authCopy(currentPrefs.language);
  const money = (usd: number) => formatMoney(usd, currentPrefs.currency);
  const savings = currentAuth?.savings ?? {
    monthKey: "",
    monthTokens: 0,
    monthUsd: 0,
    monthTrims: 0,
    totalTokens: 0,
    totalUsd: 0,
    totalTrims: 0,
  };
  const overrides = Object.entries(currentSettings.overrides).filter(([, price]) => price.inputPerMillion != null || price.outputPerMillion != null);

  app.innerHTML = `
    <main>
      <header>
        <img src="./icons/icon128.png" width="36" height="36" alt="" />
        <div>
          <h1>Token Counter</h1>
          <p>${copy.verified} ${VERIFIED_ON}</p>
          <span class="badge">${copy.localBadge}</span>
        </div>
      </header>
      <section class="savings-card" id="savings-card">
        <div class="savings-head">
          <span class="user-pill" title="${esc(currentAuth!.email)}"><span class="user-dot"></span>${esc(currentAuth!.email)}</span>
          <button id="auth-signout" class="ghost sm" type="button">${ac.signOut}</button>
        </div>
        <div class="plan-bar ${currentQuota.isPro ? "pro" : ""}" id="plan-bar">
          <span class="plan-pill">${currentQuota.isPro ? copy.quotaPro : copy.quotaFree(currentQuota.remaining ?? 0, currentQuota.limit ?? FREE_MONTHLY_TRIM_LIMIT)}</span>
          ${currentQuota.isPro ? "" : `<a class="upgrade-link" href="${PRICING_PAGE}" target="_blank" rel="noopener">${copy.upgradePro}</a>`}
        </div>
        <div class="savings-grid">
          <div class="metric">
            <span class="metric-label">${ac.monthSaved}</span>
            <span class="metric-tokens" id="month-tokens">${formatTokens(savings.monthTokens)} tokens</span>
            <span class="metric-money" id="month-money">${money(savings.monthUsd)}</span>
          </div>
          <div class="metric">
            <span class="metric-label">${ac.totalSaved}</span>
            <span class="metric-tokens" id="total-tokens">${formatTokens(savings.totalTokens)} tokens</span>
            <span class="metric-money" id="total-money">${money(savings.totalUsd)} · ${formatTokens(savings.totalTrims)} ${ac.trimsUnit}</span>
          </div>
        </div>
        <div class="savings-actions">
          <button id="send-preview" class="ghost sm" type="button" ${previewBusy ? "disabled" : ""}>${previewBusy ? ac.sendingPreview : ac.sendPreview}</button>
          <a class="feedback-link" id="send-feedback" href="https://tokencounter.chuzoly.com/#feedback" target="_blank" rel="noopener">${currentPrefs.language === "zh" ? "发送反馈 ↗" : "Send feedback ↗"}</a>
          ${previewStatus ? `<span class="auth-msg ${previewError ? "err" : "ok"}">${esc(previewStatus)}</span>` : ""}
        </div>
      </section>
      <section class="prefs">
        <p class="note">${copy.prefsLine(currentPrefs.currency)}</p>
        <a class="prefs-link" href="${PREFS_PAGE}" target="_blank" rel="noreferrer">${copy.changePrefs}</a>
      </section>
      <section>
        <h2>${copy.sitesTitle}</h2>
        ${SITES.map((site) => `
          <div class="site">
            <label class="toggle"><input type="checkbox" data-enabled="${site.id}" ${currentSettings.enabled[site.id] ? "checked" : ""} /> ${site.label}</label>
            <select data-model="${site.id}">${modelOptions(site.id, currentSettings.defaultModel[site.id])}</select>
          </div>
        `).join("")}
        <p class="note">${copy.grokNote}</p>
      </section>
      <section>
        <h2>${copy.overridesTitle}</h2>
        <div class="override">
          <select id="override-model">
            ${(["openai", "anthropic", "google"] as Provider[]).map((provider) => `<optgroup label="${PROVIDER_LABELS[provider]}">${modelsForSite("grok").filter((model) => model.provider === provider).map((model) => option(model.id, model.name, "")).join("")}</optgroup>`).join("")}
          </select>
          <div class="pair">
            <input id="override-in" type="number" min="0" step="0.01" placeholder="${copy.inputPh}" />
            <input id="override-out" type="number" min="0" step="0.01" placeholder="${copy.outputPh}" />
          </div>
          <button id="save-override" type="button">${copy.saveOverride}</button>
        </div>
        <div class="list">
          ${overrides.map(([id, price]) => {
            const model = getModel(id);
            const input = price.inputPerMillion ?? model?.schedules[0].tiers[0].inputPerMillion ?? 0;
            const output = price.outputPerMillion ?? model?.schedules[0].tiers[0].outputPerMillion ?? 0;
            return `<div><span>${model?.name ?? id} ${money(input)} / ${money(output)}</span><button class="ghost" type="button" data-clear="${id}">${copy.clear}</button></div>`;
          }).join("") || `<p class="note">${copy.noOverrides} ${VERIFIED_ON}.</p>`}
        </div>
      </section>
      <section>
        <h2>${copy.aiTitle}</h2>
        <p class="note">${copy.aiNote}</p>
        <div class="ai-row">
          <select id="ai-provider">
            ${(["openai", "anthropic", "google"] as Provider[]).map((provider) => option(provider, PROVIDER_LABELS[provider], currentAi.provider)).join("")}
          </select>
          <select id="ai-model"></select>
          <input id="ai-key" type="password" autocomplete="off" placeholder="${copy.keyPh}" value="" />
          <button id="save-ai" type="button">${copy.saveLocal}</button>
          <button id="clear-ai" class="ghost" type="button">${copy.clearKey}</button>
        </div>
        <p class="note" id="ai-status">${currentAi.apiKey ? copy.keySaved : copy.keyMissing} ${aiStatus}</p>
      </section>
      <footer>${copy.footer}</footer>
    </main>
  `;

  app.querySelector("#auth-signout")!.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "auth-sign-out" }, () => {
      currentAuth = null;
      previewStatus = "";
      renderAll();
    });
  });

  app.querySelector("#send-preview")!.addEventListener("click", () => {
    previewBusy = true;
    previewStatus = "";
    previewError = false;
    renderAll();
    chrome.runtime.sendMessage({ type: "reports-send-preview" }, (res) => {
      previewBusy = false;
      if (chrome.runtime.lastError || !res?.ok) {
        previewError = true;
        previewStatus = errorText(res?.error, currentPrefs.language);
      } else {
        previewError = false;
        previewStatus = ac.previewSent;
      }
      renderAll();
    });
  });


  app.querySelectorAll<HTMLButtonElement>("[data-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const r = Number(btn.dataset.range) === 30 ? 30 : 7;
      if (r === 30 && !currentQuota.isPro) {
        chrome.tabs.create({ url: PRICING_PAGE });
        return;
      }
      statsRange = r;
      renderAll();
    });
  });

  const csvBtn = app.querySelector<HTMLButtonElement>("#export-usage-csv");
  if (csvBtn) {
    csvBtn.addEventListener("click", () => {
      const csv = formatUsageCsv(currentUsage, statsRange);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `token-counter-usage-${statsRange}d.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  app.querySelector("#save-threshold")!.addEventListener("click", async () => {
    const enabled = app.querySelector<HTMLInputElement>("#threshold-enabled")!.checked;
    const rawVal = Number(app.querySelector<HTMLInputElement>("#threshold-value")!.value);
    currentThreshold = await saveThresholdSettings({ enabled, threshold: rawVal });
    thresholdStatus = copy.saved;
    renderAll();
  });

  const providerSelect = app.querySelector<HTMLSelectElement>("#ai-provider")!;
  const modelSelect = app.querySelector<HTMLSelectElement>("#ai-model")!;
  const fillAiModels = () => {
    const provider = providerSelect.value as Provider;
    modelSelect.innerHTML = modelsForSite("grok")
      .filter((model) => model.provider === provider)
      .map((model) => option(model.id, model.name, currentAi.model))
      .join("");
    if (![...modelSelect.options].some((item) => item.value === currentAi.model)) {
      modelSelect.selectedIndex = 0;
    }
  };
  fillAiModels();
  providerSelect.addEventListener("change", fillAiModels);

  app.querySelectorAll<HTMLInputElement>("[data-enabled]").forEach((input) => {
    input.addEventListener("change", async () => {
      const id = input.dataset.enabled as (typeof SITES)[number]["id"];
      currentSettings.enabled[id] = input.checked;
      await saveSettings(currentSettings);
    });
  });
  app.querySelectorAll<HTMLSelectElement>("[data-model]").forEach((select) => {
    select.addEventListener("change", async () => {
      const id = select.dataset.model as (typeof SITES)[number]["id"];
      currentSettings.defaultModel[id] = select.value;
      await saveSettings(currentSettings);
    });
  });
  app.querySelector("#save-override")!.addEventListener("click", async () => {
    const id = app.querySelector<HTMLSelectElement>("#override-model")!.value;
    const input = Number(app.querySelector<HTMLInputElement>("#override-in")!.value);
    const output = Number(app.querySelector<HTMLInputElement>("#override-out")!.value);
    currentSettings.overrides[id] = {
      inputPerMillion: Number.isFinite(input) && app.querySelector<HTMLInputElement>("#override-in")!.value !== "" ? input : undefined,
      outputPerMillion: Number.isFinite(output) && app.querySelector<HTMLInputElement>("#override-out")!.value !== "" ? output : undefined,
    };
    await saveSettings(currentSettings);
    renderAll();
  });
  app.querySelectorAll<HTMLButtonElement>("[data-clear]").forEach((button) => {
    button.addEventListener("click", async () => {
      delete currentSettings.overrides[button.dataset.clear!];
      await saveSettings(currentSettings);
      renderAll();
    });
  });
  app.querySelector("#save-ai")!.addEventListener("click", async () => {
    const provider = providerSelect.value as Provider;
    const next: AiSettings = {
      provider,
      model: modelSelect.value,
      apiKey: app.querySelector<HTMLInputElement>("#ai-key")!.value.trim(),
    };
    if (next.apiKey) {
      const granted = await chrome.permissions.request({ origins: [API_ORIGINS[provider]] });
      if (!granted) {
        aiStatus = copy.permDenied;
        renderAll();
        return;
      }
    }
    await saveAiSettings(next);
    currentAi = next;
    aiStatus = copy.saved;
    renderAll();
  });
  app.querySelector("#clear-ai")!.addEventListener("click", async () => {
    await chrome.storage.local.remove(AI_KEY);
    currentAi = { ...DEFAULT_AI };
    aiStatus = copy.cleared;
    renderAll();
  });
}

function renderAll() {
  if (!currentAuth) renderGate();
  else renderDashboard();
}

void Promise.all([loadSettings(), loadAiSettings(), loadPreferences(), loadAuthSession(), loadTrimQuota(), loadThresholdSettings(), loadUsageStore(), initRemotePricing()]).then(
  ([settings, ai, prefs, auth, quota, threshold, usage]) => {
    currentSettings = settings;
    currentAi = ai;
    currentPrefs = prefs;
    currentAuth = auth;
    currentQuota = getQuotaStatus(auth?.isPro ? "pro" : "free", quota);
    currentThreshold = threshold;
    currentUsage = usage;
    renderAll();
    if (auth) {
      chrome.runtime.sendMessage({ type: "auth-refresh" }, (res) => {
        if (!chrome.runtime.lastError && res?.ok) {
          currentAuth = (res.session as AuthSession | null) ?? null;
          void loadTrimQuota().then((q) => {
            currentQuota = getQuotaStatus(currentAuth?.isPro ? "pro" : "free", q);
            renderAll();
          });
        }
      });
    }
  },
);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.preferences) {
    void loadPreferences().then((prefs) => {
      currentPrefs = prefs;
      renderAll();
    });
  }
  if (area === "local" && (changes[AUTH_KEY] || changes[TRIM_QUOTA_KEY] || changes[THRESHOLD_KEY] || changes[USAGE_KEY])) {
    void Promise.all([loadThresholdSettings(), loadUsageStore()]).then(([t, u]) => {
      currentThreshold = t;
      currentUsage = u;
      renderAll();
    });
    void Promise.all([loadAuthSession(), loadTrimQuota()]).then(([auth, q]) => {
      currentAuth = auth;
      currentQuota = getQuotaStatus(auth?.isPro ? "pro" : "free", q);
      renderAll();
    });
  }
});
