import {
  CWS_REVIEWS_URL,
  DEFAULT_PREFERENCES,
  DEFAULT_RATING_STATE,
  PROVIDER_LABELS,
  estimateCost,
  evaluateModelContext,
  formatContextCompact,
  formatMoney,
  formatTokens,
  getModel,
  measurePrompt,
  normalizePreferences,
  normalizeRatingState,
  shouldShowRatingPrompt,
  type Preferences,
  type RatingPromptState,
} from "@token-counter/core";
import { PREFS_STORAGE_KEY } from "@token-counter/core/money";
import logoSvg from "../logo.svg?raw";
import { matchSite } from "../sites";
import { RATING_STORAGE_KEY, REMOTE_PRICING_KEY, SETTINGS_KEY, bumpRatingUses, handleRatingAction, initRemotePricing, loadPreferences, loadRatingState, loadSettings, mergeSettings, saveLastContext, type Settings } from "../storage";
import {
  COUNT_DEBOUNCE_MS,
  FLOATING_KEY,
  FLOATING_POSITION_KEY,
  IDLE_DELAY_MS,
  clampPosition,
  isCountableField,
  normalizeFloatingSettings,
  parsePosition,
  resolveFloatingView,
  setCollapsed,
  setGlobalEnabled,
  setSiteEnabled,
  type FieldDescriptor,
  type FloatingSettings,
  type Point,
} from "./logic";
import { loadFloatingSettings, updateFloatingSettings } from "./storage";
import { FLOATING_STYLES } from "./styles";

const HOST_MARK = "tokenCounterFloating";

const POPULAR_FLOATING_MODELS = [
  "gpt-6.3-astra",
  "claude-fable-5-2",
  "gemini-4-carbon",
  "gpt-5.4-mini",
  "claude-sonnet-5-5",
  "gpt-4o-mini",
] as const;

// The 7 dedicated AI sites keep their own v1.1 HUD (content.js).
if (!matchSite(location.hostname) && window === window.top && !document.documentElement.dataset[HOST_MARK]) {
  document.documentElement.dataset[HOST_MARK] = "1";
  bootFloating();
}

function describeField(element: Element): FieldDescriptor {
  const input = element as HTMLInputElement;
  const tag = element.tagName.toLowerCase();
  return {
    tagName: tag,
    type: tag === "input" ? input.type : null,
    autocomplete: element.getAttribute("autocomplete"),
    name: element.getAttribute("name"),
    id: element.getAttribute("id"),
    ariaLabel: element.getAttribute("aria-label"),
    placeholder: element.getAttribute("placeholder"),
    role: element.getAttribute("role"),
    contentEditable: element.hasAttribute("contenteditable") ? element.getAttribute("contenteditable") : null,
    disabled: tag === "input" || tag === "textarea" ? Boolean(input.disabled) : false,
  };
}

/** Deepest focused element, following open shadow roots. */
function deepActiveElement(): Element | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/** Returns the countable field for the focused element, or null (including sensitive fields). */
function resolveEditable(start: Element | null): HTMLElement | null {
  let node: Element | null = start;
  for (let depth = 0; node && depth < 12; depth += 1) {
    const tag = node.tagName.toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") {
      return isCountableField(describeField(node)) ? (node as HTMLElement) : null;
    }
    const html = node as HTMLElement;
    const editableAttr = node.hasAttribute("contenteditable") ? (node.getAttribute("contenteditable") ?? "").toLowerCase() : null;
    if (editableAttr === "false") return null;
    const isEditableHost = editableAttr === "true" || editableAttr === "plaintext-only" || editableAttr === "" || (node.getAttribute("role") ?? "").toLowerCase() === "textbox";
    if (isEditableHost) {
      if (!isCountableField({ ...describeField(node), contentEditable: "true", role: null })) return null;
      if (node.querySelector('input[type="password"]')) return null;
      return html;
    }
    node = node.parentElement ?? ((node.getRootNode() as ShadowRoot).host as Element | undefined) ?? null;
  }
  return null;
}

function readFieldText(element: HTMLElement): string {
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement) return element.value;
  return (element.innerText ?? element.textContent ?? "").replace(/\u00a0/g, " ");
}

function bootFloating() {
  const hostname = location.hostname.toLowerCase();
  const host = document.createElement("div");
  host.dataset.tokenCounterFloatingRoot = "1";
  host.style.cssText = "all:initial;position:fixed;z-index:2147483646;top:0;left:0;width:0;height:0;";
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = FLOATING_STYLES;
  const root = document.createElement("div");
  root.className = "tc";
  root.innerHTML = `
    <div class="pill idle" role="status" aria-live="polite">
      <span class="logo">${logoSvg.replace(/^<\?xml[^>]*>\s*/, "").replaceAll("tc-logo-grad", "tc-float-grad")}</span>
      <span class="label">Tokens</span>
      <span class="count"></span>
      <span class="cost"></span>
      <span class="ctx-wrap" hidden>
        <span class="ctx-text"></span>
        <span class="ctx-bar"><span class="ctx-fill ok" style="width:0%"></span></span>
      </span>
      <button class="model-btn" type="button" aria-haspopup="listbox" aria-expanded="false">
        <span class="model-name"></span>
        <span class="model-caret" aria-hidden="true">▾</span>
      </button>
      <span class="actions">
        <button class="icon minimize" type="button" title="Collapse to edge" aria-label="Collapse to edge">–</button>
        <button class="icon close" type="button" title="Turn off" aria-label="Turn off">×</button>
      </span>
    </div>
    <div class="menu" hidden>
      <button class="menu-site" type="button"></button>
      <button class="menu-all" type="button">Turn off everywhere</button>
      <button class="menu-cancel icon" type="button" aria-label="Cancel">×</button>
    </div>
    <div class="model-menu" role="listbox" hidden></div>
    <div class="rate-pop" role="dialog" hidden>
      <div class="rate-msg"></div>
      <div class="rate-btns">
        <button class="rate-btn rate-go" type="button"></button>
        <button class="rate-btn ghost rate-later" type="button"></button>
        <button class="rate-btn ghost rate-never" type="button"></button>
      </div>
    </div>
    <button class="edge-tab" type="button" title="Show Token Counter" aria-label="Show Token Counter" hidden>
      <span class="logo small">${logoSvg.replace(/^<\?xml[^>]*>\s*/, "").replaceAll("tc-logo-grad", "tc-float-tab-grad")}</span>
    </button>
  `;
  shadow.append(style, root);

  const pill = root.querySelector<HTMLElement>(".pill")!;
  const countEl = root.querySelector<HTMLElement>(".count")!;
  const costEl = root.querySelector<HTMLElement>(".cost")!;
  const ctxWrap = root.querySelector<HTMLElement>(".ctx-wrap")!;
  const ctxText = root.querySelector<HTMLElement>(".ctx-text")!;
  const ctxFill = root.querySelector<HTMLElement>(".ctx-fill")!;
  const ratePop = root.querySelector<HTMLElement>(".rate-pop")!;
  const rateMsg = root.querySelector<HTMLElement>(".rate-msg")!;
  const rateGo = root.querySelector<HTMLButtonElement>(".rate-go")!;
  const rateLater = root.querySelector<HTMLButtonElement>(".rate-later")!;
  const rateNever = root.querySelector<HTMLButtonElement>(".rate-never")!;
  const modelBtn = root.querySelector<HTMLButtonElement>(".model-btn")!;
  const modelNameEl = root.querySelector<HTMLElement>(".model-name")!;
  const labelEl = root.querySelector<HTMLElement>(".label")!;
  const minimizeBtn = root.querySelector<HTMLButtonElement>(".minimize")!;
  const closeBtn = root.querySelector<HTMLButtonElement>(".close")!;
  const menu = root.querySelector<HTMLElement>(".menu")!;
  const menuSite = root.querySelector<HTMLButtonElement>(".menu-site")!;
  const menuAll = root.querySelector<HTMLButtonElement>(".menu-all")!;
  const menuCancel = root.querySelector<HTMLButtonElement>(".menu-cancel")!;
  const modelMenu = root.querySelector<HTMLElement>(".model-menu")!;
  const edgeTab = root.querySelector<HTMLButtonElement>(".edge-tab")!;

  let floating: FloatingSettings = normalizeFloatingSettings(undefined);
  let settings: Settings | null = null;
  let prefs: Preferences = { ...DEFAULT_PREFERENCES };
  let savedPos: Point | null = null;
  let tracked: HTMLElement | null = null;
  let typing = false;
  let menuOpen = false;
  let modelMenuOpen = false;
  let idleTimer = 0;
  let countTimer = 0;
  let ready = false;
  let currentTokens = 0;
  let ratingState: RatingPromptState = { ...DEFAULT_RATING_STATE };
  let lastUseRecordedAt = 0;

  const zh = () => prefs.language === "zh";

  function viewport() {
    return {
      width: document.documentElement.clientWidth || window.innerWidth,
      height: document.documentElement.clientHeight || window.innerHeight,
    };
  }

  function mount() {
    if (!host.isConnected) (document.body ?? document.documentElement).append(host);
  }

  function placePopover(el: HTMLElement, pos: Point, size: { width: number; height: number }, alignRight = true) {
    const vp = viewport();
    const mw = el.offsetWidth || 200;
    const mh = el.offsetHeight || 70;
    let left = alignRight ? pos.left + size.width - mw : pos.left;
    left = Math.min(Math.max(8, left), Math.max(8, vp.width - mw - 8));
    let top = pos.top - mh - 6;
    if (top < 8) top = Math.min(pos.top + size.height + 6, vp.height - mh - 8);
    el.style.left = Math.round(left) + "px";
    el.style.top = Math.round(top) + "px";
  }

  function placeUI() {
    const vp = viewport();
    const size = { width: pill.offsetWidth || 120, height: pill.offsetHeight || 34 };
    const fallback = { left: vp.width - size.width - 16, top: vp.height - size.height - 16 };
    const pos = clampPosition(savedPos ?? fallback, vp, size);
    pill.style.left = pos.left + "px";
    pill.style.top = pos.top + "px";
    const tabTop = Math.min(Math.max(8, pos.top), Math.max(8, vp.height - 54));
    edgeTab.style.top = tabTop + "px";
    if (menuOpen) placePopover(menu, pos, size, true);
    if (modelMenuOpen) placePopover(modelMenu, pos, size, true);
    if (!ratePop.hidden) placePopover(ratePop, pos, size, true);
  }

  function applyLabels() {
    labelEl.textContent = zh() ? "Token" : "Tokens";
    menuSite.textContent = zh() ? "在此网站关闭" : "Hide on this site";
    menuAll.textContent = zh() ? "在所有网站关闭" : "Turn off everywhere";
    minimizeBtn.title = zh() ? "收起到边缘" : "Collapse to edge";
    closeBtn.title = zh() ? "关闭" : "Turn off";
    modelBtn.title = zh() ? "切换计费模型" : "Switch pricing model";
    edgeTab.title = zh() ? "显示 Token Counter" : "Show Token Counter";
    rateMsg.textContent = zh() ? "觉得好用吗？给个评分对我们帮助很大。" : "Enjoying Token Counter? A quick rating helps a lot.";
    rateGo.textContent = zh() ? "去评分" : "Rate it";
    rateLater.textContent = zh() ? "以后再说" : "Not now";
    rateNever.textContent = zh() ? "不再提示" : "Don't ask again";
  }

  function renderModelMenu() {
    modelMenu.innerHTML = "";
    const activeId = floating.model;
    for (const id of POPULAR_FLOATING_MODELS) {
      const m = getModel(id);
      if (!m) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "model-opt" + (m.id === activeId ? " selected" : "");
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", m.id === activeId ? "true" : "false");
      const nameSpan = document.createElement("span");
      nameSpan.textContent = m.name;
      const provSpan = document.createElement("small");
      provSpan.textContent = PROVIDER_LABELS[m.provider];
      btn.append(nameSpan, provSpan);
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        modelMenuOpen = false;
        void updateFloatingSettings((current) => ({ ...current, model: m.id })).then((next) => {
          floating = next;
          render();
        });
      });
      modelMenu.append(btn);
    }
  }

  function renderCount() {
    if (!tracked || !tracked.isConnected) return;
    const text = readFieldText(tracked);
    const model = getModel(floating.model) ?? getModel(settings?.defaultModel.chatgpt ?? "");
    const provider = model?.provider ?? "openai";
    const measured = measurePrompt(text);
    currentTokens = measured.byProvider[provider].tokens;
    countEl.textContent = formatTokens(currentTokens) + " tok";
    if (model) {
      const cost = estimateCost({ modelId: model.id, inputTokens: currentTokens, outputTokens: 0, overrides: settings?.overrides });
      costEl.textContent = "≈ " + formatMoney(cost.inputCostUsd, prefs.currency);
      modelNameEl.textContent = model.name;
      const ctx = evaluateModelContext(model.id, currentTokens);
      if (ctx.contextWindow) {
        ctxWrap.hidden = false;
        ctxText.textContent = formatContextCompact(ctx);
        ctxFill.style.width = `${Math.min(100, Math.max(0, ctx.barPercent))}%`;
        ctxFill.className = `ctx-fill ${ctx.severity}`;
      } else {
        ctxWrap.hidden = true;
      }
      void saveLastContext({ tokens: currentTokens, modelId: model.id, hostname, updatedAt: Date.now() });
    } else {
      costEl.textContent = "";
      modelNameEl.textContent = "";
      ctxWrap.hidden = true;
    }
    const now = Date.now();
    if (currentTokens >= 3 && now - lastUseRecordedAt >= 15_000) {
      lastUseRecordedAt = now;
      void bumpRatingUses(1).then((next) => {
        ratingState = next;
        render();
      });
    }
  }

  function render() {
    if (!ready) return;
    const view = resolveFloatingView({ settings: floating, hostname, typing });
    if (view === "hidden") {
      host.hidden = true;
      menuOpen = false;
      modelMenuOpen = false;
      menu.hidden = true;
      modelMenu.hidden = true;
      ratePop.hidden = true;
      return;
    }
    mount();
    host.hidden = false;
    edgeTab.hidden = view !== "tab";
    pill.hidden = view === "tab";
    pill.classList.toggle("idle", view === "idle");
    pill.classList.toggle("active", view === "active");
    if (view !== "active") {
      modelMenuOpen = false;
    }
    if (view !== "active" && view !== "idle") {
      menuOpen = false;
    }
    menu.hidden = !menuOpen || pill.hidden;
    modelMenu.hidden = !modelMenuOpen || pill.hidden;
    modelBtn.setAttribute("aria-expanded", String(modelMenuOpen));
    if (modelMenuOpen) renderModelMenu();
    if (view === "active") renderCount();
    if (view === "idle") {
      countEl.textContent = "";
      costEl.textContent = "";
      modelNameEl.textContent = "";
      ctxWrap.hidden = true;
    }
    ratePop.hidden = view !== "active" || menuOpen || modelMenuOpen || !shouldShowRatingPrompt(ratingState);
    placeUI();
  }

  function scheduleCount() {
    window.clearTimeout(countTimer);
    countTimer = window.setTimeout(() => {
      if (typing) renderCount();
    }, COUNT_DEBOUNCE_MS);
  }

  function setTyping(next: boolean) {
    typing = next;
    window.clearTimeout(idleTimer);
    if (next) {
      idleTimer = window.setTimeout(() => {
        pill.classList.add("settled");
      }, IDLE_DELAY_MS);
      pill.classList.remove("settled");
    }
    render();
  }

  function focusChanged() {
    const field = resolveEditable(deepActiveElement());
    if (field) {
      tracked = field;
      setTyping(true);
      return;
    }
    const active = deepActiveElement();
    if (active === host || (active && host.contains(active))) return;
    if (modelMenuOpen || menuOpen) return;
    tracked = null;
    setTyping(false);
  }

  document.addEventListener("focusin", () => window.setTimeout(focusChanged, 0), true);
  document.addEventListener("focusout", () => window.setTimeout(focusChanged, 0), true);
  const onEdit = (event: Event) => {
    const target = event.composedPath()[0];
    if (!(target instanceof Element)) return;
    const field = resolveEditable(target);
    if (!field) {
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        tracked = null;
        if (typing) setTyping(false);
      }
      return;
    }
    tracked = field;
    if (!typing) setTyping(true);
    else {
      pill.classList.remove("settled");
      scheduleCount();
    }
  };
  document.addEventListener("input", onEdit, true);
  document.addEventListener("keyup", onEdit, true);
  document.addEventListener("compositionend", onEdit, true);
  const recountActive = () =>
    window.setTimeout(() => {
      const active = deepActiveElement();
      if (active) onEdit({ composedPath: () => [active] } as unknown as Event);
    }, 0);
  document.addEventListener("paste", recountActive, true);
  document.addEventListener("cut", recountActive, true);

  // Dragging
  let drag: { pointerId: number; startX: number; startY: number; originLeft: number; originTop: number; active: boolean; target: HTMLElement } | null = null;
  let suppressClick = false;

  function startDrag(event: PointerEvent, target: HTMLElement) {
    if (event.button !== 0) return;
    if (target === pill && (event.target as Element | null)?.closest?.("button")) return;
    const rect = target.getBoundingClientRect();
    drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originLeft: rect.left, originTop: rect.top, active: false, target };
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  }

  pill.addEventListener("pointerdown", (event) => startDrag(event, pill));
  edgeTab.addEventListener("pointerdown", (event) => startDrag(event, edgeTab));

  const onMove = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.active && Math.hypot(dx, dy) < 4) return;
    drag.active = true;
    pill.classList.add("dragging");
    const size = { width: pill.offsetWidth || 120, height: pill.offsetHeight || 34 };
    savedPos = clampPosition({ left: drag.originLeft + dx, top: drag.originTop + dy }, viewport(), size);
    placeUI();
  };
  const onUp = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const wasActive = drag.active;
    drag = null;
    pill.classList.remove("dragging");
    if (wasActive) {
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
      if (savedPos) void chrome.storage.local.set({ [FLOATING_POSITION_KEY]: savedPos }).catch(() => undefined);
    }
  };
  window.addEventListener("pointermove", onMove, true);
  window.addEventListener("pointerup", onUp, true);
  window.addEventListener("pointercancel", onUp, true);

  root.addEventListener(
    "click",
    (event) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );

  // Close menus when clicking outside our shadow host
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!menuOpen && !modelMenuOpen) return;
      if (event.composedPath().includes(host)) return;
      menuOpen = false;
      modelMenuOpen = false;
      render();
    },
    true,
  );

  modelBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    menuOpen = false;
    modelMenuOpen = !modelMenuOpen;
    render();
  });

  edgeTab.addEventListener("click", () => {
    if (suppressClick) return;
    void updateFloatingSettings((current) => setCollapsed(current, false)).then((next) => {
      floating = next;
      render();
    });
  });
  minimizeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    menuOpen = false;
    modelMenuOpen = false;
    void updateFloatingSettings((current) => setCollapsed(current, true)).then((next) => {
      floating = next;
      render();
    });
  });
  closeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    modelMenuOpen = false;
    menuOpen = !menuOpen;
    render();
  });
  menuCancel.addEventListener("click", () => {
    menuOpen = false;
    render();
  });
  menuSite.addEventListener("click", () => {
    menuOpen = false;
    void updateFloatingSettings((current) => setSiteEnabled(current, hostname, false)).then((next) => {
      floating = next;
      render();
    });
  });
  menuAll.addEventListener("click", () => {
    menuOpen = false;
    void updateFloatingSettings((current) => setGlobalEnabled(current, false)).then((next) => {
      floating = next;
      render();
    });
  });
  rateGo.addEventListener("click", () => {
    window.open(CWS_REVIEWS_URL, "_blank", "noopener,noreferrer");
    void handleRatingAction("rate").then((next) => {
      ratingState = next;
      render();
    });
  });
  rateLater.addEventListener("click", () => {
    void handleRatingAction("later").then((next) => {
      ratingState = next;
      render();
    });
  });
  rateNever.addEventListener("click", () => {
    void handleRatingAction("never").then((next) => {
      ratingState = next;
      render();
    });
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && (menuOpen || modelMenuOpen)) {
        menuOpen = false;
        modelMenuOpen = false;
        render();
      }
    },
    true,
  );

  window.addEventListener("resize", () => placeUI());

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[FLOATING_KEY]) {
      floating = normalizeFloatingSettings(changes[FLOATING_KEY].newValue);
      render();
    }
    if (area === "local" && changes[FLOATING_POSITION_KEY]) {
      savedPos = parsePosition(changes[FLOATING_POSITION_KEY].newValue);
      placeUI();
    }
    if (area === "local" && changes[REMOTE_PRICING_KEY]) {
      void initRemotePricing().then(() => render());
    }
    if (area === "local" && changes[RATING_STORAGE_KEY]) {
      ratingState = normalizeRatingState(changes[RATING_STORAGE_KEY].newValue);
      render();
    }
    if (area === "sync" && changes[SETTINGS_KEY]) {
      settings = mergeSettings(changes[SETTINGS_KEY].newValue);
      render();
    }
    if (area === "sync" && changes[PREFS_STORAGE_KEY]) {
      prefs = normalizePreferences(changes[PREFS_STORAGE_KEY].newValue);
      applyLabels();
      render();
    }
  });

  void Promise.all([
    loadFloatingSettings(),
    loadSettings(),
    loadPreferences(),
    chrome.storage.local.get(FLOATING_POSITION_KEY).catch(() => ({}) as Record<string, unknown>),
    loadRatingState(),
    initRemotePricing().catch(() => undefined),
  ]).then(([f, s, p, posStore, r]) => {
    floating = f;
    settings = s;
    prefs = p;
    savedPos = parsePosition((posStore as Record<string, unknown>)[FLOATING_POSITION_KEY]);
    ratingState = r;
    ready = true;
    applyLabels();
    focusChanged();
    render();
  });
}
