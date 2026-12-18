import { useEffect, useMemo, useRef, useState } from "react";
import {
  FREE_MONTHLY_TRIM_LIMIT,
  compareCosts,
  formatMoney,
  formatTokens,
  measurePrompt,
  simplifyPrompt,
  type AiTrimMode,
  type Provider,
} from "@token-counter/core";
import { usePrefs } from "./prefs";
import type { AuthApi } from "./webauth";

export type TrimChoice = "local" | AiTrimMode;

interface Delta {
  before: number;
  after: number;
  pct: number;
  savedUsd: number;
  changed: boolean;
}

const COPY = {
  en: {
    modeLabel: "Trim mode",
    modes: {
      local: "Local Trim",
      compact: "AI Compact",
      english: "To English (-40%)",
      structured: "Structured",
    } as Record<TrimChoice, string>,
    run: {
      local: "✨ Run Local Trim",
      compact: "✨ Run AI Compact",
      english: "✨ Run AI To English",
      structured: "✨ Run AI Structured",
    } as Record<TrimChoice, string>,
    running: "Trimming with AI…",
    undo: "Undo",
    reset: "Reset",
    copy: "Copy",
    copied: "Copied ✓",
    chars: "characters",
    quotaFree: (n: number, limit: number) => n + "/" + limit + " left this month",
    quotaPro: "Pro · Unlimited",
    signInTitle: "Sign in to use AI Deep Trim",
    signInBody:
      "Free accounts get 6 free AI trims every month, including To English (-40%). Local Trim stays free and unlimited without signing in.",
    signInBtn: "Sign in with email →",
    useLocal: "Use Local Trim instead",
    quotaTitle: "You've used all 6 free AI trims this month",
    quotaBody: "Upgrade to Pro for unlimited AI Deep Trim, or keep using Local Trim for free.",
    quotaBtn: "See Pro plans →",
    errGeneric: "AI trim is temporarily unavailable. Please try again, or use Local Trim.",
    errEmpty: "Type or paste a prompt first.",
    noChange: "This prompt is already concise — nothing to trim.",
    delta: (b: number, a: number, pct: number, money: string) =>
      "Saved " + formatTokens(b - a) + " tokens: " + formatTokens(b) + " → " + formatTokens(a) + " (-" + pct + "%)" + (money ? " · est. " + money : ""),
    grew: (b: number, a: number) => "AI rewrote the prompt: " + formatTokens(b) + " → " + formatTokens(a) + " tokens.",
  },
  zh: {
    modeLabel: "精简模式",
    modes: {
      local: "本地快剪",
      compact: "极简压缩",
      english: "转英文省 Token",
      structured: "结构化要点",
    } as Record<TrimChoice, string>,
    run: {
      local: "✨ 运行本地快剪",
      compact: "✨ 运行 AI 极简压缩",
      english: "✨ 运行 AI 转英文省 Token",
      structured: "✨ 运行 AI 结构化要点",
    } as Record<TrimChoice, string>,
    running: "AI 精简中…",
    undo: "撤销",
    reset: "重置",
    copy: "复制",
    copied: "已复制 ✓",
    chars: "字符",
    quotaFree: (n: number, limit: number) => "本月剩余 " + n + "/" + limit + " 次",
    quotaPro: "Pro 无限次",
    signInTitle: "登录后即可使用 AI 深度精简",
    signInBody: "免费账号每月可免费使用 6 次 AI 精简（含「转英文省 Token」）。未登录也可以随时使用免费、不限次的本地快剪。",
    signInBtn: "用邮箱登录 →",
    useLocal: "改用本地快剪",
    quotaTitle: "本月 6 次免费 AI 精简已用完",
    quotaBody: "升级 Pro 即可无限次使用 AI 深度精简，或继续免费使用本地快剪。",
    quotaBtn: "查看 Pro 方案 →",
    errGeneric: "AI 精简暂时不可用，请稍后再试，或改用本地快剪。",
    errEmpty: "请先输入或粘贴提示词。",
    noChange: "当前提示词已经非常精炼，无需再精简。",
    delta: (b: number, a: number, pct: number, money: string) =>
      "省下 " + formatTokens(b - a) + " tokens：" + formatTokens(b) + " → " + formatTokens(a) + "（-" + pct + "%）" + (money ? " · " + money : ""),
    grew: (b: number, a: number) => "AI 已重写提示词：" + formatTokens(b) + " → " + formatTokens(a) + " tokens。",
  },
};

/** Tiny per-request savings should not render as $0.00; show per 1,000 requests instead. */
function savedMoneyText(usd: number, currency: Parameters<typeof formatMoney>[1], zh: boolean): string {
  if (!(usd > 0)) return "";
  const isZero = (txt: string) => !/[1-9]/.test(txt);
  const one = formatMoney(usd, currency);
  if (!isZero(one)) return zh ? "每次请求约省 " + one : one + " saved per request";
  const perK = formatMoney(usd * 1000, currency);
  if (isZero(perK)) return "";
  return zh ? "每 1,000 次请求约省 " + perK : perK + " saved per 1,000 requests";
}

const CHOICES: TrimChoice[] = ["local", "compact", "english", "structured"];

function tokensFor(text: string, provider: Provider): number {
  return measurePrompt(text).byProvider[provider].tokens;
}

function inputCostFor(text: string, modelId: string): number {
  const rows = compareCosts({ text, outputTokens: 0, featuredOnly: false });
  return rows.find((r) => r.modelId === modelId)?.inputCostUsd ?? 0;
}

export function TrimToolbar({
  authApi,
  text,
  onText,
  onReset,
  provider = "openai",
  modelId = "gpt-6.3-astra",
  idPrefix = "try",
  onSignIn,
}: {
  authApi: AuthApi;
  text: string;
  onText: (next: string) => void;
  onReset: () => void;
  provider?: Provider;
  modelId?: string;
  idPrefix?: string;
  onSignIn: () => void;
}) {
  const { prefs } = usePrefs();
  const t = prefs.language === "zh" ? COPY.zh : COPY.en;
  const [mode, setMode] = useState<TrimChoice>("local");
  const [busy, setBusy] = useState(false);
  const [undoText, setUndoText] = useState<string | null>(null);
  const [delta, setDelta] = useState<Delta | null>(null);
  const [error, setError] = useState("");
  const [quotaHit, setQuotaHit] = useState(false);
  const [copied, setCopied] = useState(false);
  const session = authApi.session;
  const signedIn = Boolean(session);
  const isPro = Boolean(session?.isPro);
  const limit = session?.trimLimit ?? FREE_MONTHLY_TRIM_LIMIT;
  const remaining =
    typeof session?.trimsRemaining === "number"
      ? session.trimsRemaining
      : Math.max(0, limit - (session?.trimsUsed ?? 0));
  const quotaEmpty = signedIn && !isPro && (quotaHit || remaining <= 0);
  const isAi = mode !== "local";
  const reqId = useRef(0);

  const lastSet = useRef<string | null>(null);
  useEffect(() => {
    if (lastSet.current != null && text !== lastSet.current) {
      setDelta(null);
      setError("");
    }
    lastSet.current = null;
  }, [text]);

  function apply(before: string, after: string) {
    const b = tokensFor(before, provider);
    const a = tokensFor(after, provider);
    const saved = Math.max(0, b - a);
    const usd = Math.max(0, inputCostFor(before, modelId) - inputCostFor(after, modelId));
    const changed = after !== before && saved > 0;
    setUndoText(before);
    lastSet.current = after;
    onText(after);
    setDelta({
      before: b,
      after: a,
      pct: b > 0 ? Math.round((saved / b) * 100) : 0,
      savedUsd: usd,
      changed,
    });
    if (saved > 0) void authApi.recordSavings(saved, usd);
  }

  function runLocal() {
    setError("");
    if (!text.trim()) {
      setError(t.errEmpty);
      return;
    }
    const res = simplifyPrompt(text, { modelId });
    if (res.savedTokens <= 0 || res.simplified === text) {
      setDelta({ before: res.originalTokens, after: res.simplifiedTokens, pct: 0, savedUsd: 0, changed: false });
      return;
    }
    apply(text, res.simplified);
  }

  async function runAi(aiMode: AiTrimMode) {
    setError("");
    if (!text.trim()) {
      setError(t.errEmpty);
      return;
    }
    if (!session || quotaEmpty) return;
    const id = ++reqId.current;
    const before = text;
    setBusy(true);
    try {
      const res = await fetch("/api/ai/trim", {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + session.sessionToken,
          Accept: "application/json",
        },
        body: JSON.stringify({ prompt: before, mode: aiMode, language: prefs.language }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        trimmed?: string;
        used?: number;
        limit?: number | null;
        remaining?: number | null;
        plan?: "free" | "pro";
        trimMonth?: string;
        error?: string;
      };
      if (id !== reqId.current) return;
      if (res.status === 401) {
        authApi.clearSession();
        return;
      }
      if (res.status === 402 || data.error === "quota_exceeded") {
        setQuotaHit(true);
        authApi.updateTrimQuota({ plan: "free", used: FREE_MONTHLY_TRIM_LIMIT, limit: FREE_MONTHLY_TRIM_LIMIT, remaining: 0, trimMonth: data.trimMonth });
        return;
      }
      if (!res.ok || typeof data.trimmed !== "string" || !data.trimmed.trim()) {
        setError(t.errGeneric);
        return;
      }
      authApi.updateTrimQuota({ plan: data.plan, used: data.used, limit: data.limit, remaining: data.remaining, trimMonth: data.trimMonth });
      apply(before, data.trimmed.trim());
    } catch {
      if (id === reqId.current) setError(t.errGeneric);
    } finally {
      if (id === reqId.current) setBusy(false);
    }
  }

  function run() {
    if (mode === "local") {
      runLocal();
      return;
    }
    if (!signedIn) {
      onSignIn();
      return;
    }
    void runAi(mode);
  }

  function undo() {
    if (undoText == null) return;
    lastSet.current = undoText;
    onText(undoText);
    setUndoText(null);
    setDelta(null);
    setError("");
  }

  function reset() {
    reqId.current++;
    setBusy(false);
    setUndoText(null);
    setDelta(null);
    setError("");
    lastSet.current = null;
    onReset();
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }

  const primaryDisabled = busy || (isAi && signedIn && quotaEmpty);
  const measured = useMemo(() => measurePrompt(text), [text]);

  return (
    <div className="trim-toolbar" id={idPrefix + "-trim-toolbar"}>
      <div className="trim-modes" role="radiogroup" aria-label={t.modeLabel}>
        {CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            role="radio"
            aria-checked={mode === choice}
            className={"trim-pill" + (mode === choice ? " on" : "") + (choice !== "local" ? " ai" : "")}
            id={idPrefix + "-mode-" + choice}
            onClick={() => {
              setMode(choice);
              setError("");
            }}
          >
            {choice !== "local" ? <span className="trim-pill-ai" aria-hidden="true">AI</span> : null}
            {t.modes[choice]}
          </button>
        ))}
        {isAi && signedIn ? (
          <span className={"trim-quota" + (isPro ? " pro" : remaining <= 1 ? " low" : "")} id={idPrefix + "-quota"}>
            {isPro ? t.quotaPro : t.quotaFree(remaining, limit)}
          </span>
        ) : null}
      </div>

      <div className="trim-actions">
        <div className="trim-btns">
          <button type="button" className="btn trim-run" onClick={run} disabled={primaryDisabled} id={idPrefix + "-trim-btn"}>
            {busy ? (
              <>
                <span className="trim-spinner" aria-hidden="true" />
                {t.running}
              </>
            ) : (
              t.run[mode]
            )}
          </button>
          <button type="button" className="btn ghost" onClick={undo} disabled={undoText == null} id={idPrefix + "-undo-btn"}>
            {t.undo}
          </button>
          {undoText != null ? (
            <button type="button" className="btn ghost" onClick={() => void copyResult()} id={idPrefix + "-copy-btn"}>
              {copied ? t.copied : t.copy}
            </button>
          ) : null}
          <button type="button" className="btn ghost" onClick={reset} id={idPrefix + "-reset-btn"}>
            {t.reset}
          </button>
        </div>
        <div className="trim-counts">
          <span><strong>{formatTokens(measured.characters)}</strong> {t.chars}</span>
          <span aria-hidden="true">·</span>
          <span><strong>{formatTokens(measured.byProvider[provider].tokens)}</strong> tokens</span>
        </div>
      </div>

      {isAi && !signedIn ? (
        <div className="trim-notice" role="status" id={idPrefix + "-signin-notice"}>
          <div>
            <strong>{t.signInTitle}</strong>
            <p>{t.signInBody}</p>
          </div>
          <div className="trim-notice-actions">
            <button type="button" className="btn btn-sm" onClick={onSignIn} id={idPrefix + "-signin-btn"}>{t.signInBtn}</button>
            <button type="button" className="btn btn-sm ghost" onClick={() => { setMode("local"); runLocal(); }}>{t.useLocal}</button>
          </div>
        </div>
      ) : null}

      {isAi && quotaEmpty ? (
        <div className="trim-notice warn" role="status" id={idPrefix + "-quota-notice"}>
          <div>
            <strong>{t.quotaTitle}</strong>
            <p>{t.quotaBody}</p>
          </div>
          <div className="trim-notice-actions">
            <a className="btn btn-sm" href="/#pricing" id={idPrefix + "-upgrade-btn"}>{t.quotaBtn}</a>
            <button type="button" className="btn btn-sm ghost" onClick={() => { setMode("local"); runLocal(); }}>{t.useLocal}</button>
          </div>
        </div>
      ) : null}

      {error ? <p className="trim-error" role="alert">{error}</p> : null}

      {delta ? (
        <p className={"sandbox-delta" + (delta.changed ? " ok" : "")} role="status" id={idPrefix + "-delta"}>
          {delta.changed
            ? t.delta(delta.before, delta.after, delta.pct, savedMoneyText(delta.savedUsd, prefs.currency, prefs.language === "zh"))
            : delta.after !== delta.before
              ? t.grew(delta.before, delta.after)
              : t.noChange}
        </p>
      ) : null}
    </div>
  );
}

