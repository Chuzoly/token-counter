import {
  applyRemotePricing,
  compareCosts,
  countTokensForProvider,
  formatMoney,
  formatTokens,
  simplifyPrompt,
  validateRemotePricing,
  type CurrencyCode,
  type Language,
} from "@token-counter/core";

export interface SelectionOverlayPayload {
  text: string;
  currency: CurrencyCode;
  language: Language;
  remotePricing?: unknown;
}

const HOST_ID = "tc-selection-overlay-host";

const OVERLAY_CSS = `
:host {
  all: initial;
  position: fixed;
  top: 18px;
  right: 18px;
  z-index: 2147483647;
  font: 13px/1.45 "Avenir Next", "Segoe UI", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif;
}
* { box-sizing: border-box; }
.card {
  width: min(360px, calc(100vw - 28px));
  background: #fffdfb;
  color: #1a1633;
  border: 1px solid rgba(26, 16, 92, 0.16);
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(20, 12, 60, 0.24);
  padding: 14px;
  display: grid;
  gap: 10px;
}
@media (prefers-color-scheme: dark) {
  .card {
    background: #1b1536;
    color: #f4f0ff;
    border-color: rgba(255, 255, 255, 0.14);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
  }
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 800;
  font-size: 13px;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(135deg, #4c3ad4, #8b5cf6);
}
.close {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  opacity: 0.65;
  font-size: 18px;
  line-height: 1;
  padding: 2px 6px;
  cursor: pointer;
  border-radius: 6px;
}
.close:hover { opacity: 1; background: rgba(127, 127, 160, 0.14); }
.metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.metric {
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(76, 58, 212, 0.07);
}
.metric span { display: block; font-size: 11px; opacity: 0.72; }
.metric strong { font-size: 16px; font-weight: 800; }
.models {
  display: grid;
  gap: 5px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  padding: 5px 8px;
  border-radius: 8px;
  background: rgba(127, 127, 160, 0.08);
}
.row b { font-weight: 700; }
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.trim-copy {
  flex: 1;
  appearance: none;
  border: 0;
  border-radius: 10px;
  padding: 9px 12px;
  font: inherit;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, #4c3ad4, #7c3aed);
  cursor: pointer;
}
.trim-copy:hover { filter: brightness(1.06); }
.status {
  margin: 0;
  font-size: 12px;
  color: #0d6b3c;
  min-height: 16px;
}
@media (prefers-color-scheme: dark) {
  .status { color: #6ee7b7; }
}
`;

function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => fallbackCopy(text),
    );
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function showSelectionOverlay(payload: SelectionOverlayPayload) {
  const text = (payload?.text || "").trim();
  if (!text) return;

  if (payload.remotePricing) {
    const valid = validateRemotePricing(payload.remotePricing);
    if (valid) applyRemotePricing(valid);
  }

  const existing = document.getElementById(HOST_ID);
  if (existing) existing.remove();

  const zh = payload.language === "zh";
  const currency = payload.currency || "USD";
  const tokenCount = countTokensForProvider("openai", text);
  const charCount = text.length;
  const rows = compareCosts({ text, outputTokens: 0 });

  const pickIds = ["gpt-6.3-astra", "claude-fable-5-2", "gemini-4-carbon", "gpt-6-mini", "claude-haiku-5-5"];
  const picked = pickIds
    .map((id) => rows.find((r) => r.modelId === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const topRows = (picked.length > 0 ? picked : rows).slice(0, 4);

  const host = document.createElement("div");
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = OVERLAY_CSS;

  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="head">
      <div class="brand"><span class="dot"></span><span>Token Counter</span></div>
      <button class="close" type="button" aria-label="Close">×</button>
    </div>
    <div class="metrics">
      <div class="metric">
        <span>${zh ? "Token 数（OpenAI 精确）" : "Tokens (OpenAI exact)"}</span>
        <strong>${formatTokens(tokenCount)}</strong>
      </div>
      <div class="metric">
        <span>${zh ? "字符数" : "Characters"}</span>
        <strong>${charCount.toLocaleString()}</strong>
      </div>
    </div>
    <div class="models"></div>
    <div class="actions">
      <button class="trim-copy" type="button">${zh ? "✨ 精简并复制" : "✨ Trim & Copy"}</button>
    </div>
    <p class="status"></p>
  `;

  const modelsEl = card.querySelector(".models")!;
  for (const row of topRows) {
    const div = document.createElement("div");
    div.className = "row";
    const nameSpan = document.createElement("span");
    nameSpan.textContent = row.modelName;
    const costB = document.createElement("b");
    costB.textContent = formatMoney(row.inputCostUsd, currency);
    div.append(nameSpan, costB);
    modelsEl.append(div);
  }

  const statusEl = card.querySelector<HTMLElement>(".status")!;
  const closeBtn = card.querySelector<HTMLButtonElement>(".close")!;
  const trimBtn = card.querySelector<HTMLButtonElement>(".trim-copy")!;

  const cleanup = () => {
    document.removeEventListener("keydown", onKey);
    host.remove();
  };
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") cleanup();
  };
  document.addEventListener("keydown", onKey);
  closeBtn.addEventListener("click", cleanup);

  trimBtn.addEventListener("click", () => {
    const res = simplifyPrompt(text, { provider: "openai", modelId: topRows[0]?.modelId || "gpt-6.3-astra" });
    void copyText(res.simplified).then((ok) => {
      if (!ok) {
        statusEl.textContent = zh ? "复制失败，请手动复制。" : "Copy failed.";
        return;
      }
      if (res.savedTokens > 0) {
        statusEl.textContent = zh
          ? `已复制精简版，省 ${formatTokens(res.savedTokens)} tokens（-${res.savedPercent}%） ✓`
          : `Copied trimmed text! Saved ${formatTokens(res.savedTokens)} tokens (-${res.savedPercent}%) ✓`;
      } else {
        statusEl.textContent = zh ? "已复制文本（当前已较精简） ✓" : "Copied text (already concise) ✓";
      }
    });
  });

  shadow.append(style, card);
  document.documentElement.append(host);
}

(globalThis as unknown as { __tokenCounterShowSelection?: (p: SelectionOverlayPayload) => void }).__tokenCounterShowSelection =
  showSelectionOverlay;
