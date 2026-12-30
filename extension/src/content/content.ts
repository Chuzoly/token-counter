import {
  formatContextCompact,
  DEFAULT_PREFERENCES,
  PROVIDER_LABELS,
  compareCosts,
  countTokensForProvider,
  estimateCost,
  evaluateModelContext,
  formatContextSummary,
  formatMoney,
  formatSavingsBadge,
  formatTokens,
  getModel,
  getPricingUpdatedAt,
  localizeLabel,
  measurePrompt,
  measureTrimSavings,
  normalizePreferences,
  simplifyPrompt,
  type Preferences,
  type AiTrimMode,
  type Provider,
  type ThresholdSettings,
  DEFAULT_THRESHOLD_SETTINGS,
  checkThresholdAlert,
} from "@token-counter/core";
import logoSvg from "../logo.svg?raw";
import { currentSite, findComposer, readComposerText, writeComposerText } from "./composer";
import { STYLES } from "./styles";
import { PREFS_PAGE, uiCopy } from "../ui-copy";
import { FREE_MONTHLY_TRIM_LIMIT, PRICING_PAGE, getQuotaStatus, type QuotaStatus } from "@token-counter/core/quota";
import { AUTH_KEY, DEFAULT_SETTINGS, REMOTE_PRICING_KEY, SETTINGS_KEY, THRESHOLD_KEY, TRIM_QUOTA_KEY, bumpRatingUses, initRemotePricing, loadAuthSession, loadPreferences, loadSettings, loadThresholdSettings, loadTrimQuota, saveLastContext, type Settings } from "../storage";
import type { SiteId } from "../sites";
import { FLOATING_KEY, isEnabledForHost, normalizeFloatingSettings, type FloatingSettings } from "../floating/logic";
import { loadFloatingSettings } from "../floating/storage";

const site = currentSite();
if (site && !document.documentElement.dataset.tokenCounter) {
  document.documentElement.dataset.tokenCounter = "1";
  void boot(site.id);
}

function boot(siteId: SiteId) {
  const matched = currentSite();
  if (!matched) return;
  let lastRatingBumpAt = 0;
  const profile = matched;

  const host = document.createElement("div");
  host.dataset.tokenCounterRoot = "1";
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLES;
  const wrap = document.createElement("div");
  wrap.className = "wrap";
  wrap.innerHTML = `
    <div class="pill">
      <span class="grip" aria-hidden="true"></span>
      <span class="logo">${logoSvg.replace(/^<\?xml[^>]*>\s*/, "").replaceAll("tc-logo-grad", "tc-logo-pill")}</span>
      <button class="stats" type="button"></button>
      <button class="trim-btn" type="button">✨ Trim</button>
    </div>
    <div class="scrim" hidden></div>
    <section class="sheet compare" hidden>
      <div class="sheet-head">
        <h2 class="compare-title">Compare model costs</h2>
        <button class="ghost reset-pos" type="button" hidden>Reset position</button>
      </div>
      <p class="prefs-meta"></p>
      <p class="sub compare-note"></p>
      <div class="context-box" hidden>
        <div class="context-head"><span class="context-text"></span></div>
        <div class="context-bar"><div class="context-fill ok" style="width:0%"></div></div>
      </div>
      <div class="output-row">
        <label><span class="output-text">Expected output tokens</span> <input class="output" type="number" min="0" step="1" value="0" /></label>
        <button class="ghost close-compare" type="button">Close</button>
      </div>
      <div class="columns"></div>
      <a class="prefs-link" href="${PREFS_PAGE}" target="_blank" rel="noreferrer">Change Language & Currency on Website ↗</a>
      <p class="foot compare-foot"></p>
    </section>
    <section class="sheet trim" hidden>
      <div class="sheet-head">
        <h2 class="trim-title">Trim preview</h2>
        <button class="ghost reset-pos" type="button" hidden>Reset position</button>
      </div>
      <p class="prefs-meta"></p>
      <p class="quota-line"></p>
      <div class="upgrade-card" hidden>
        <p class="upgrade-title"></p>
        <p class="upgrade-body"></p>
        <a class="upgrade-btn" href="${PRICING_PAGE}" target="_blank" rel="noreferrer">Upgrade to Pro ↗</a>
      </div>
      <p class="hint"></p>
      <p class="badge"></p>
      <textarea></textarea>
      <p class="error"></p>
      <div class="actions">
        <button class="primary apply" type="button">Replace the composer</button>
        <button class="ghost undo" type="button" disabled>Undo</button>
        <button class="ghost cancel" type="button">Cancel</button>
      </div>
      <div class="ai-trim-box">
        <div class="mode-pills" role="group" aria-label="AI Deep Trim mode">
          <button class="mode-pill active" type="button" data-mode="compact">Compact</button>
          <button class="mode-pill" type="button" data-mode="english">To English (-40%)</button>
          <button class="mode-pill" type="button" data-mode="structured">Structured</button>
        </div>
        <button class="pro-ai" type="button">✨ AI Deep Trim</button>
      </div>
      <button class="ai" type="button">AI deep simplify</button>
      <a class="prefs-link" href="${PREFS_PAGE}" target="_blank" rel="noreferrer">Change Language & Currency on Website ↗</a>
      <p class="foot ai-foot"></p>
    </section>
  `;
  shadow.append(style, wrap);
  document.documentElement.append(host);

  const stats = wrap.querySelector<HTMLButtonElement>(".stats")!;
  const trimButton = wrap.querySelector<HTMLButtonElement>(".trim-btn")!;
  const scrim = wrap.querySelector<HTMLElement>(".scrim")!;
  const compare = wrap.querySelector<HTMLElement>(".compare")!;
  const trim = wrap.querySelector<HTMLElement>(".trim")!;
  const columns = wrap.querySelector<HTMLElement>(".columns")!;
  const note = wrap.querySelector<HTMLElement>(".compare-note")!;
  const output = wrap.querySelector<HTMLInputElement>(".output")!;
  const badge = wrap.querySelector<HTMLElement>(".badge")!;
  const editor = wrap.querySelector<HTMLTextAreaElement>("textarea")!;
  const error = wrap.querySelector<HTMLElement>(".error")!;
  const undo = wrap.querySelector<HTMLButtonElement>(".undo")!;
  const applyBtn = wrap.querySelector<HTMLButtonElement>(".apply")!;
  const proAiBtn = wrap.querySelector<HTMLButtonElement>(".pro-ai")!;
  const modePills = Array.from(wrap.querySelectorAll<HTMLButtonElement>(".mode-pill"));
  const aiBtn = wrap.querySelector<HTMLButtonElement>(".ai")!;
  const contextBox = wrap.querySelector<HTMLElement>(".context-box")!;
  const contextText = wrap.querySelector<HTMLElement>(".context-text")!;
  const contextFill = wrap.querySelector<HTMLElement>(".context-fill")!;
  const quotaLine = wrap.querySelector<HTMLElement>(".quota-line")!;
  const upgradeCard = wrap.querySelector<HTMLElement>(".upgrade-card")!;
  const upgradeTitle = wrap.querySelector<HTMLElement>(".upgrade-title")!;
  const upgradeBody = wrap.querySelector<HTMLElement>(".upgrade-body")!;
  const upgradeBtn = wrap.querySelector<HTMLAnchorElement>(".upgrade-btn")!;

  let settings: Settings = structuredClone(DEFAULT_SETTINGS);
  let floating: FloatingSettings = normalizeFloatingSettings(undefined);
  /** v1.2 master/per-site switches shared with the all-site floating counter. */
  const floatingAllows = () => isEnabledForHost(floating, location.hostname, settings.enabled[siteId]);
  let cachedConvoTokens = 0;
  let cachedConvoAt = 0;
  let cachedConvoProvider: Provider | null = null;
  const CONVO_TTL_MS = 1200;

  function estimateConversationTokens(provider: Provider, force = false): number {
    const now = Date.now();
    if (!force && cachedConvoProvider === provider && now - cachedConvoAt < CONVO_TTL_MS) {
      return cachedConvoTokens;
    }
    const seen = new Set<Element>();
    const chunks: string[] = [];
    let totalChars = 0;
    const MAX_CHARS = 350_000;
    for (const selector of profile.messageSelectors) {
      let nodes: NodeListOf<Element>;
      try {
        nodes = document.querySelectorAll(selector);
      } catch {
        continue;
      }
      for (const el of nodes) {
        if (totalChars >= MAX_CHARS) break;
        if (seen.has(el)) continue;
        if (composer && (el === composer || el.contains(composer) || composer.contains(el))) continue;
        if (el.closest("[data-token-counter-root]")) continue;
        let nested = false;
        for (const prev of seen) {
          if (prev.contains(el)) {
            nested = true;
            break;
          }
        }
        if (nested) continue;
        const txt = ((el as HTMLElement).innerText || el.textContent || "").trim();
        if (!txt) continue;
        seen.add(el);
        const slice = txt.length + totalChars > MAX_CHARS ? txt.slice(0, MAX_CHARS - totalChars) : txt;
        chunks.push(slice);
        totalChars += slice.length;
      }
      if (chunks.length > 0) break;
    }
    cachedConvoTokens = chunks.length > 0 ? countTokensForProvider(provider, chunks.join("\n")) : 0;
    cachedConvoAt = now;
    cachedConvoProvider = provider;
    return cachedConvoTokens;
  }
  let prefs: Preferences = DEFAULT_PREFERENCES;
  let composer: HTMLElement | null = null;
  let outputTokens = 0;
  let undoText: string | null = null;
  let aiConfigured = false;
  let isVerified = false;
  let quotaStatus: QuotaStatus = getQuotaStatus("free", null);
  let selectedAiMode: AiTrimMode = "compact";
  let thresholdSettings: ThresholdSettings = { ...DEFAULT_THRESHOLD_SETTINGS };
  let lastSubmitAt = 0;
  let measureTimer = 0;
  const pill = wrap.querySelector<HTMLElement>(".pill")!;
  const logo = wrap.querySelector<HTMLElement>(".logo")!;
  const resetButtons = Array.from(wrap.querySelectorAll<HTMLButtonElement>(".reset-pos"));
  const POSITION_KEY = "pillPosition:" + location.hostname;
  const EDGE = 8;
  const DRAG_THRESHOLD = 4;
  /** User-chosen top-left of the pill in viewport coordinates, or null for composer-anchored default. */
  let customPos: { left: number; top: number } | null = null;
  let suppressClick = false;

  const pricingProvider = (): Provider => getModel(settings.defaultModel[siteId])?.provider ?? "openai";
  const labels = () => uiCopy(prefs.language);

  function applyLabels() {
    const copy = labels();
    stats.title = copy.compareTitle;
    resetButtons.forEach((button) => {
      button.textContent = copy.resetPosition;
      button.title = copy.resetPositionHint;
    });
    pill.title = copy.dragHint;
    logo.title = copy.resetPositionHint;
    trimButton.textContent = copy.trimButton;
    wrap.querySelector(".compare-title")!.textContent = copy.compareTitle;
    wrap.querySelector(".output-text")!.textContent = copy.outputLabel;
    wrap.querySelector(".close-compare")!.textContent = copy.close;
    wrap.querySelector(".trim-title")!.textContent = copy.trimTitle;
    wrap.querySelector(".hint")!.textContent = copy.trimHint;
    editor.setAttribute("aria-label", copy.editorLabel);
    wrap.querySelector(".apply")!.textContent = copy.apply;
    undo.textContent = copy.undo;
    wrap.querySelector(".cancel")!.textContent = copy.cancel;
    wrap.querySelector(".ai")!.textContent = copy.ai;
    wrap.querySelector(".ai-foot")!.textContent = copy.aiFoot;
    wrap.querySelector(".compare-foot")!.textContent = `${copy.pricingSynced(getPricingUpdatedAt())} · ${copy.localBadge}`;
    wrap.querySelectorAll(".prefs-meta").forEach((node) => {
      node.textContent = copy.prefsLine(prefs.currency);
    });
    wrap.querySelectorAll(".prefs-link").forEach((node) => {
      node.textContent = copy.changePrefs;
    });
    modePills.forEach((btn) => {
      const m = btn.dataset.mode;
      if (m === "compact") btn.textContent = copy.aiModeCompact;
      else if (m === "english") btn.textContent = copy.aiModeEnglish;
      else if (m === "structured") btn.textContent = copy.aiModeStructured;
    });
    renderQuota();
  }

  function renderQuota() {
    const copy = labels();
    upgradeTitle.textContent = copy.quotaLimitTitle;
    upgradeBody.textContent = copy.quotaLimitBody;
    upgradeBtn.textContent = copy.upgradePro;
    if (!isVerified) {
      proAiBtn.textContent = copy.aiTrimSignInBtn;
      proAiBtn.classList.add("locked");
      proAiBtn.disabled = false;
      return;
    }
    if (quotaStatus.isPro) {
      quotaLine.textContent = copy.quotaPro;
      quotaLine.className = "quota-line pro";
      upgradeCard.hidden = true;
      applyBtn.disabled = false;
      aiBtn.disabled = false;
      proAiBtn.textContent = copy.aiTrimProBtn;
      proAiBtn.classList.remove("locked");
      proAiBtn.disabled = false;
      return;
    }
    const rem = quotaStatus.remaining ?? 0;
    const lim = quotaStatus.limit ?? FREE_MONTHLY_TRIM_LIMIT;
    quotaLine.textContent = copy.quotaFree(rem, lim);
    quotaLine.className = rem <= 0 ? "quota-line limit" : "quota-line";
    upgradeCard.hidden = rem > 0;
    applyBtn.disabled = rem <= 0;
    aiBtn.disabled = rem <= 0;
    if (rem > 0) {
      proAiBtn.textContent = copy.aiTrimFreeBtn(rem, lim);
      proAiBtn.classList.remove("locked");
      proAiBtn.disabled = false;
    } else {
      proAiBtn.textContent = copy.aiTrimExhaustedBtn;
      proAiBtn.classList.add("locked");
      proAiBtn.disabled = false;
    }
  }

  function syncQuotaFromBackground() {
    chrome.runtime.sendMessage({ type: "trim-quota-status" }, (response) => {
      if (chrome.runtime.lastError || !response?.ok || !response.status) return;
      quotaStatus = response.status as QuotaStatus;
      renderQuota();
    });
  }

  function accuracyText(label: string): string {
    const copy = labels();
    if (label === "精确") return copy.exact;
    if (label === "估算") return copy.estimate;
    return label;
  }

  function setOpen(which: "compare" | "trim" | null) {
    const open = which !== null;
    scrim.hidden = !open;
    compare.hidden = which !== "compare";
    trim.hidden = which !== "trim";
    updateResetButtons();
    if (open) {
      // Host stays sized to the pill wherever it is; the sheet is positioned
      // relative to the pill so it never jumps to the top-left corner.
      placeSheet(which === "compare" ? compare : trim);
    } else {
      place();
    }
  }

  function viewportSize() {
    return {
      width: document.documentElement.clientWidth || window.innerWidth,
      height: document.documentElement.clientHeight || window.innerHeight,
    };
  }

  function pillSize() {
    return { width: pill.offsetWidth || 280, height: pill.offsetHeight || 32 };
  }

  function clampPos(left: number, top: number) {
    const vp = viewportSize();
    const size = pillSize();
    const maxLeft = Math.max(EDGE, vp.width - size.width - EDGE);
    const maxTop = Math.max(EDGE, vp.height - size.height - EDGE);
    return {
      left: Math.round(Math.min(Math.max(EDGE, left), maxLeft)),
      top: Math.round(Math.min(Math.max(EDGE, top), maxTop)),
    };
  }

  function setHostPos(left: number, top: number) {
    host.style.left = left + "px";
    host.style.top = top + "px";
    host.style.right = "auto";
    host.style.bottom = "auto";
    const size = pillSize();
    host.style.width = size.width + "px";
    host.style.height = size.height + "px";
  }

  function placeSheet(sheet: HTMLElement) {
    const vp = viewportSize();
    const rect = pill.getBoundingClientRect();
    const gap = 8;
    sheet.style.left = "0px";
    sheet.style.top = "0px";
    sheet.style.bottom = "auto";
    sheet.style.right = "auto";
    sheet.style.transform = "none";
    sheet.style.maxHeight = "";
    const natural = sheet.getBoundingClientRect();
    const width = natural.width;
    const spaceBelow = vp.height - rect.bottom - gap - EDGE;
    const spaceAbove = rect.top - gap - EDGE;
    const wanted = Math.min(natural.height, vp.height - 2 * EDGE);
    const below = spaceBelow >= wanted || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(120, Math.min(wanted, below ? spaceBelow : spaceAbove));
    sheet.style.maxHeight = maxHeight + "px";
    const height = Math.min(sheet.getBoundingClientRect().height, maxHeight);
    let top = below ? rect.bottom + gap : rect.top - gap - height;
    if (top < EDGE) top = EDGE;
    if (top + height > vp.height - EDGE) top = Math.max(EDGE, vp.height - EDGE - height);
    // Prefer aligning the sheet's right edge with the pill's right edge (matches default dock).
    let left = rect.right - width;
    left = Math.min(Math.max(EDGE, left), Math.max(EDGE, vp.width - width - EDGE));
    sheet.style.left = Math.round(left) + "px";
    sheet.style.top = Math.round(top) + "px";
  }

  function repositionOpenSheet() {
    if (!compare.hidden) placeSheet(compare);
    else if (!trim.hidden) placeSheet(trim);
  }

  function updateResetButtons() {
    resetButtons.forEach((button) => {
      button.hidden = customPos === null;
    });
    wrap.classList.toggle("custom-pos", customPos !== null);
  }

  function saveCustomPos() {
    try {
      if (customPos) void chrome.storage.local.set({ [POSITION_KEY]: customPos });
      else void chrome.storage.local.remove(POSITION_KEY);
    } catch {
      /* storage unavailable: position simply won't persist */
    }
  }

  function resetPosition() {
    customPos = null;
    saveCustomPos();
    updateResetButtons();
    place();
    repositionOpenSheet();
  }

  function place() {
    if (!composer) return;
    if (customPos) {
      customPos = clampPos(customPos.left, customPos.top);
      setHostPos(customPos.left, customPos.top);
      repositionOpenSheet();
      return;
    }
    const rect = composer.getBoundingClientRect();
    const size = pillSize();
    let top = rect.top - size.height - 8;
    if (top < EDGE) top = Math.min(rect.bottom + 8, window.innerHeight - size.height - EDGE);
    const left = Math.max(EDGE, Math.min(rect.right - size.width, window.innerWidth - size.width - EDGE));
    const clamped = clampPos(left, top);
    setHostPos(clamped.left, clamped.top);
    repositionOpenSheet();
  }

  function renderPill(text: string) {
    trimButton.hidden = false;
    const model = getModel(settings.defaultModel[siteId]);
    const provider = model?.provider ?? "openai";
    const measured = measurePrompt(text);
    const tokens = measured.byProvider[provider].tokens;
    const accuracy = measured.byProvider[provider].label;
    const cost = model
      ? estimateCost({
          modelId: model.id,
          inputTokens: tokens,
          outputTokens: 0,
          overrides: settings.overrides,
        })
      : null;
    const copy = labels();
    const modelLabel = model?.name.replace(/^(GPT-|Claude |Gemini )/, "") ?? copy.modelFallback;
    stats.innerHTML = "";
    const add = (className: string, value: string) => {
      const span = document.createElement("span");
      span.className = className;
      span.textContent = value;
      stats.append(span);
    };
    add("model", profile.provider === null ? `${copy.comparePrefix} ${modelLabel}` : modelLabel);
    add("chars", `${formatTokens(measured.characters)} ${copy.chars}`);
    add("sep", "·");
    add("tokens", `${formatTokens(tokens)} tokens`);
    add("acc", accuracyText(accuracy));
    add("sep", "·");
    add("cost", cost ? formatMoney(cost.inputCostUsd, prefs.currency) : formatMoney(0, prefs.currency));
    const alert = checkThresholdAlert(tokens, thresholdSettings);
    pill.classList.toggle("threshold-warn", alert.severity === "warn");
    pill.classList.toggle("threshold-danger", alert.severity === "danger");
    if (alert.exceeded) {
      const tb = document.createElement("span");
      tb.className = "threshold-badge";
      const limStr = formatTokens(alert.threshold);
      tb.textContent = `> ${limStr}`;
      tb.title = copy.thresholdTip(limStr);
      stats.append(tb);
    }
    if (model) {
      const totalCtxTokens = estimateConversationTokens(provider) + tokens;
      const ctx = evaluateModelContext(model.id, totalCtxTokens);
      const inputCtx = evaluateModelContext(model.id, tokens);
      if (inputCtx.contextWindow) {
        const meter = document.createElement("span");
        meter.className = "pill-context";
        meter.title = formatContextSummary(ctx, prefs.language);
        const text = document.createElement("span");
        text.textContent = formatContextCompact(inputCtx);
        const bar = document.createElement("span");
        bar.className = "pill-context-bar";
        bar.setAttribute("role", "progressbar");
        bar.setAttribute("aria-label", prefs.language === "zh" ? "上下文窗口用量" : "Context window usage");
        bar.setAttribute("aria-valuemin", "0");
        bar.setAttribute("aria-valuemax", "100");
        bar.setAttribute("aria-valuenow", String(Math.round(inputCtx.barPercent)));
        const fill = document.createElement("span");
        fill.className = `context-fill ${inputCtx.severity}`;
        fill.style.display = "block";
        fill.style.width = `${inputCtx.barPercent}%`;
        bar.append(fill);
        meter.append(text, bar);
        stats.append(meter);
      }
      void saveLastContext({ tokens, modelId: model.id, hostname: location.hostname.toLowerCase(), updatedAt: Date.now() });
    }
    const now = Date.now();
    if (tokens >= 3 && now - lastRatingBumpAt >= 15_000) {
      lastRatingBumpAt = now;
      void bumpRatingUses(1);
    }
    place();
  }

  function renderCompare(text: string) {
    const measured = measurePrompt(text);
    const copy = labels();
    note.textContent = profile.provider === null ? copy.grokNote : copy.compareNote;
    const activeModel = getModel(settings.defaultModel[siteId]);
    if (activeModel) {
      const provider = activeModel.provider;
      const draftTokens = measured.byProvider[provider].tokens;
      const totalCtxTokens = estimateConversationTokens(provider, true) + draftTokens;
      const ctx = evaluateModelContext(activeModel.id, totalCtxTokens);
      contextBox.hidden = false;
      contextText.textContent = formatContextSummary(ctx, prefs.language);
      contextFill.style.width = `${Math.round(ctx.barPercent)}%`;
      contextFill.className = `context-fill ${ctx.severity}`;
    } else {
      contextBox.hidden = true;
    }
    columns.innerHTML = "";
    for (const provider of ["openai", "anthropic", "google"] as const) {
      const column = document.createElement("div");
      column.className = "col";
      const title = document.createElement("h3");
      title.textContent = PROVIDER_LABELS[provider];
      const line = document.createElement("p");
      line.className = "token-line";
      const info = measured.byProvider[provider];
      line.textContent = `${formatTokens(info.tokens)} tokens · ${accuracyText(info.label)}`;
      column.append(title, line);
      const rows = compareCosts({
        text,
        outputTokens,
        overrides: settings.overrides,
        featuredOnly: true,
        providers: [provider],
      });
      for (const row of rows) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `row${row.modelId === settings.defaultModel[siteId] ? " active" : ""}`;
        const name = document.createElement("strong");
        name.textContent = row.modelName;
        const price = document.createElement("b");
        price.textContent = formatMoney(outputTokens > 0 ? row.totalCostUsd : row.inputCostUsd, prefs.currency);
        const meta = document.createElement("em");
        const tier = localizeLabel(row.tierLabel, prefs.language);
        const schedule = localizeLabel(row.scheduleLabel, prefs.language);
        meta.textContent = `${tier}${schedule ? ` · ${schedule}` : ""} · ${copy.inputWord} ${formatMoney(row.inputCostUsd, prefs.currency)}`;
        button.append(name, price, meta);
        button.addEventListener("click", () => {
          settings.defaultModel[siteId] = row.modelId;
          void chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
          renderPill(text);
          renderCompare(text);
        });
        column.append(button);
      }
      columns.append(column);
    }
  }

  function currentText(): string {
    return composer ? readComposerText(composer) : "";
  }

  function refreshSavings() {
    const result = measureTrimSavings(currentText(), editor.value, {
      provider: pricingProvider(),
      modelId: settings.defaultModel[siteId],
      overrides: settings.overrides,
    });
    badge.textContent = result.savedTokens > 0
      ? formatSavingsBadge(result.savedTokens, result.savedPercent, result.savedCostUsd, prefs)
      : labels().noSavings;
  }

  function openTrim() {
    if (!composer) return;
    error.textContent = "";
    const result = simplifyPrompt(currentText(), {
      provider: pricingProvider(),
      modelId: settings.defaultModel[siteId],
      overrides: settings.overrides,
    });
    editor.value = result.simplified;
    refreshSavings();
    renderQuota();
    syncQuotaFromBackground();
    if (isVerified) {
      chrome.runtime.sendMessage({ type: "auth-refresh" }, () => {
        if (!chrome.runtime.lastError) syncQuotaFromBackground();
      });
    }
    setOpen("trim");
  }

  function scheduleMeasure() {
    window.clearTimeout(measureTimer);
    measureTimer = window.setTimeout(() => {
      const text = currentText();
      renderPill(text);
      if (!compare.hidden) renderCompare(text);
      if (!trim.hidden) refreshSavings();
    }, 90);
  }

  function scan() {
    if (!floatingAllows()) {
      host.hidden = true;
      setOpen(null);
      return;
    }
    const next = findComposer(profile);
    if (next !== composer) {
      composer = next;
      if (composer) {
        composer.addEventListener("input", scheduleMeasure);
        composer.addEventListener("keyup", scheduleMeasure);
        composer.addEventListener("paste", scheduleMeasure);
        composer.addEventListener("compositionend", scheduleMeasure);
        composer.addEventListener("keydown", (ev: KeyboardEvent) => {
          if (ev.key !== "Enter" || ev.shiftKey || ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          const now = Date.now();
          if (now - lastSubmitAt < 1500) return;
          const txt = currentText().trim();
          if (!txt) return;
          lastSubmitAt = now;
          const model = getModel(settings.defaultModel[siteId]);
          const provider = model?.provider ?? "openai";
          const measured = measurePrompt(txt);
          const tok = measured.byProvider[provider].tokens;
          const cost = model
            ? estimateCost({ modelId: model.id, inputTokens: tok, outputTokens: 0, overrides: settings.overrides })
            : null;
          chrome.runtime.sendMessage({
            type: "usage-record",
            modelId: model?.id || settings.defaultModel[siteId],
            tokens: tok,
            usd: cost?.inputCostUsd ?? 0,
            prompts: 1,
          });
        });
      }
    }
    host.hidden = !composer;
    if (composer) scheduleMeasure();
    else place();
  }

  function detectDark(): boolean {
    const root = document.documentElement;
    if (root.classList.contains("dark") || root.dataset.theme === "dark") return true;
    const color = getComputedStyle(document.body).backgroundColor;
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      const luminance = (0.2126 * Number(match[1]) + 0.7152 * Number(match[2]) + 0.0722 * Number(match[3])) / 255;
      if (luminance < 0.45) return true;
      if (luminance > 0.62) return false;
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  // ---- Free drag (Pointer Events) ----
  let dragState: {
    pointerId: number;
    startX: number;
    startY: number;
    originLeft: number;
    originTop: number;
    active: boolean;
  } | null = null;

  pill.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const rect = pill.getBoundingClientRect();
    dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      active: false,
    };
    // Pointer capture starts only once the drag threshold is crossed, so plain
    // clicks still reach the Compare / Trim buttons as their target.
  });

  // Listen on window so moves are tracked even before pointer capture starts
  // (capture begins only after the drag threshold, keeping plain clicks intact).
  window.addEventListener("pointermove", (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (!dragState.active) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      dragState.active = true;
      pill.classList.add("dragging");
      try {
        pill.setPointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    }
    event.preventDefault();
    customPos = clampPos(dragState.originLeft + dx, dragState.originTop + dy);
    setHostPos(customPos.left, customPos.top);
    repositionOpenSheet();
  });

  const endDrag = (event: PointerEvent) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const wasActive = dragState.active;
    dragState = null;
    pill.classList.remove("dragging");
    try {
      if (pill.hasPointerCapture(event.pointerId)) pill.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    if (wasActive) {
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
      updateResetButtons();
      saveCustomPos();
    }
  };
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  pill.addEventListener("lostpointercapture", (event) => {
    if (dragState && event.pointerId === dragState.pointerId) endDrag(event);
  });
  // A drag that ends on a button must not trigger Compare / Trim.
  pill.addEventListener(
    "click",
    (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
  pill.addEventListener("dragstart", (event) => event.preventDefault());
  logo.addEventListener("dblclick", (event) => {
    event.preventDefault();
    event.stopPropagation();
    resetPosition();
  });
  resetButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      resetPosition();
    });
  });

  stats.addEventListener("click", () => {
    if (compare.hidden) {
      renderCompare(currentText());
      setOpen("compare");
    } else setOpen(null);
  });
  trimButton.addEventListener("click", (event) => {
    event.stopPropagation();
    openTrim();
  });
  scrim.addEventListener("click", () => setOpen(null));
  wrap.querySelector(".close-compare")!.addEventListener("click", () => setOpen(null));
  wrap.querySelector(".cancel")!.addEventListener("click", () => setOpen(null));
  output.addEventListener("input", () => {
    outputTokens = Math.max(0, Math.round(Number(output.value) || 0));
    renderCompare(currentText());
  });
  editor.addEventListener("input", refreshSavings);
  applyBtn.addEventListener("click", () => {
    if (!composer) return;
    if (!quotaStatus.allowed) {
      renderQuota();
      return;
    }
    applyBtn.disabled = true;
    chrome.runtime.sendMessage({ type: "trim-consume" }, (res) => {
      if (chrome.runtime.lastError || !res?.allowed) {
        if (res?.status) quotaStatus = res.status as QuotaStatus;
        renderQuota();
        return;
      }
      if (res.status) quotaStatus = res.status as QuotaStatus;
      renderQuota();
      if (!composer) return;
      const before = readComposerText(composer);
      const after = editor.value;
      const ok = writeComposerText(composer, after);
      if (ok) void bumpRatingUses(1);
      if (ok) {
        const saved = measureTrimSavings(before, after, {
          provider: pricingProvider(),
          modelId: settings.defaultModel[siteId],
          overrides: settings.overrides,
        });
        if (saved.savedTokens > 0 || saved.savedCostUsd > 0) {
          chrome.runtime.sendMessage({
            type: "savings-record",
            tokensSaved: saved.savedTokens,
            usdSaved: saved.savedCostUsd,
            trimsCount: 1,
          });
          chrome.runtime.sendMessage({
            type: "usage-record",
            modelId: settings.defaultModel[siteId],
            tokens: 0,
            usd: 0,
            tokensSaved: saved.savedTokens,
            prompts: 0,
          });
        }
        undoText = before;
        undo.disabled = false;
        error.textContent = labels().replaced;
        scheduleMeasure();
      } else {
        error.textContent = labels().writeFailed;
      }
    });
  });
  undo.addEventListener("click", () => {
    if (!composer || undoText == null) return;
    writeComposerText(composer, undoText);
    undoText = null;
    undo.disabled = true;
    error.textContent = labels().undone;
    scheduleMeasure();
  });
  modePills.forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.mode;
      if (m === "compact" || m === "english" || m === "structured") {
        selectedAiMode = m;
        modePills.forEach((p) => p.classList.toggle("active", p === btn));
      }
    });
  });

  proAiBtn.addEventListener("click", () => {
    if (!isVerified) {
      chrome.runtime.sendMessage({ type: "open-verify" });
      return;
    }
    if (!quotaStatus.isPro && (quotaStatus.remaining ?? 0) <= 0) {
      chrome.runtime.sendMessage({ type: "open-pricing" });
      return;
    }
    const text = currentText().trim();
    if (!text) return;
    proAiBtn.disabled = true;
    error.textContent = labels().aiTrimRequesting;
    chrome.runtime.sendMessage(
      { type: "pro-ai-trim", text, language: prefs.language, mode: selectedAiMode },
      (response) => {
        proAiBtn.disabled = false;
        if (chrome.runtime.lastError) {
          error.textContent = chrome.runtime.lastError.message || labels().aiFailed;
          return;
        }
        if (response?.status) {
          quotaStatus = response.status as QuotaStatus;
          renderQuota();
        }
        if (response?.unauthorized) {
          chrome.runtime.sendMessage({ type: "open-verify" });
          return;
        }
        if (response?.quotaExceeded) {
          renderQuota();
          error.textContent = labels().quotaLimitTitle;
          return;
        }
        if (!response?.ok || !response?.text) {
          error.textContent = response?.error || labels().aiFailed;
          return;
        }
        editor.value = response.text;
        refreshSavings();
        error.textContent = labels().aiTrimDone;
      },
    );
  });
  aiBtn.addEventListener("click", () => {
    if (!aiConfigured) {
      error.textContent = labels().needKey;
      return;
    }
    if (!quotaStatus.allowed) {
      renderQuota();
      return;
    }
    error.textContent = labels().requesting;
    chrome.runtime.sendMessage({ type: "trim-consume" }, (quotaRes) => {
      if (chrome.runtime.lastError || !quotaRes?.allowed) {
        if (quotaRes?.status) quotaStatus = quotaRes.status as QuotaStatus;
        renderQuota();
        error.textContent = "";
        return;
      }
      if (quotaRes.status) quotaStatus = quotaRes.status as QuotaStatus;
      renderQuota();
      chrome.runtime.sendMessage({ type: "ai-simplify", text: currentText() }, (response) => {
        if (chrome.runtime.lastError || !response?.ok) {
          error.textContent = response?.error || chrome.runtime.lastError?.message || labels().aiFailed;
          return;
        }
        editor.value = response.text;
        refreshSavings();
        error.textContent = labels().aiDone;
      });
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(null);
  });

  const hook = (name: "pushState" | "replaceState") => {
    const original = history[name];
    history[name] = function patched(this: History, ...args: Parameters<History["pushState"]>) {
      const result = original.apply(this, args);
      window.setTimeout(scan, 50);
      return result;
    };
  };
  hook("pushState");
  hook("replaceState");
  window.addEventListener("popstate", () => window.setTimeout(scan, 50));
  window.addEventListener("resize", () => {
    place();
    repositionOpenSheet();
  });
  document.addEventListener("scroll", place, true);

  const observer = new MutationObserver(() => {
    window.clearTimeout(measureTimer);
    measureTimer = window.setTimeout(scan, 160);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.setInterval(() => {
    wrap.classList.toggle("dark", detectDark());
  }, 1500);
  wrap.classList.toggle("dark", detectDark());

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.preferences) {
      prefs = normalizePreferences(changes.preferences.newValue);
      applyLabels();
      scheduleMeasure();
    }
    if (area === "sync" && changes[SETTINGS_KEY]) {
      void loadSettings().then((next) => {
        settings = next;
        scan();
      });
    }
    if (area === "local" && changes[FLOATING_KEY]) {
      floating = normalizeFloatingSettings(changes[FLOATING_KEY].newValue);
      scan();
    }
    if (area === "local" && changes[POSITION_KEY]) {
      const value = changes[POSITION_KEY].newValue as { left?: unknown; top?: unknown } | undefined;
      customPos =
        value && typeof value.left === "number" && typeof value.top === "number"
          ? { left: value.left, top: value.top }
          : null;
      updateResetButtons();
      place();
      repositionOpenSheet();
    }
    if (area === "local" && changes[AUTH_KEY]) {
      isVerified = Boolean((changes[AUTH_KEY].newValue as { sessionToken?: string } | undefined)?.sessionToken);
      syncQuotaFromBackground();
      scheduleMeasure();
    }
    if (area === "local" && changes[TRIM_QUOTA_KEY]) {
      syncQuotaFromBackground();
    }
    if (area === "local" && changes[THRESHOLD_KEY]) {
      void loadThresholdSettings().then((t) => {
        thresholdSettings = t;
        scheduleMeasure();
      });
    }
    if (area === "local" && changes[REMOTE_PRICING_KEY]) {
      void initRemotePricing().then(() => {
        applyLabels();
        scheduleMeasure();
      });
    }
    if (area === "local" && changes.aiSettings) {
      chrome.runtime.sendMessage({ type: "ai-status" }, (response) => {
        aiConfigured = Boolean(response?.configured);
      });
    }
  });

  applyLabels();

  const loadPosition = async (): Promise<{ left: number; top: number } | null> => {
    try {
      const stored = (await chrome.storage.local.get(POSITION_KEY))[POSITION_KEY] as
        | { left?: unknown; top?: unknown }
        | undefined;
      if (stored && typeof stored.left === "number" && typeof stored.top === "number" && Number.isFinite(stored.left) && Number.isFinite(stored.top)) {
        return { left: stored.left, top: stored.top };
      }
    } catch {
      /* ignore */
    }
    return null;
  };

  void Promise.all([loadSettings(), loadPreferences(), loadPosition(), loadAuthSession(), loadTrimQuota(), loadThresholdSettings(), initRemotePricing(), loadFloatingSettings()]).then(([next, nextPrefs, savedPos, authSession, savedQuota, savedThreshold, , savedFloating]) => {
    chrome.runtime.sendMessage({ type: "pricing-sync" }, () => {
      if (!chrome.runtime.lastError) {
        void initRemotePricing().then(() => {
          applyLabels();
          scheduleMeasure();
        });
      }
    });
    settings = next;
    prefs = nextPrefs;
    customPos = savedPos;
    isVerified = Boolean(authSession?.sessionToken);
    quotaStatus = getQuotaStatus(authSession?.isPro ? "pro" : "free", savedQuota);
    thresholdSettings = savedThreshold;
    floating = savedFloating;
    updateResetButtons();
    applyLabels();
    chrome.runtime.sendMessage({ type: "ai-status" }, (response) => {
      aiConfigured = Boolean(response?.configured);
    });
    scan();
  });
}
