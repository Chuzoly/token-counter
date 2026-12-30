import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import {
  AUTH_LOCAL_KEY,
  AUTH_UPDATE_MESSAGE,
  CURRENCIES,
  FREE_MONTHLY_TRIM_LIMIT,
  PRO_MONTHLY_USD,
  PRO_YEARLY_USD,
  MODELS,
  PRICING_SOURCES,
  PROMPT_PRESETS,
  PROVIDER_LABELS,
  VERIFIED_ON,
  compareCosts,
  formatContext,
  formatMoney,
  formatSavingsBadge,
  formatTokens,
  localizeAccuracy,
  localizeLabel,
  localizeNote,
  localizeWarning,
  measurePrompt,
  normalizeAuthSession,
  normalizeSavings,
  simplifyPrompt,
  type AuthSession,
  type CurrencyCode,
  type Language,
  type ModelSpec,
  type Provider,
} from "@token-counter/core";
import { copy } from "./copy";
import { CWS_URL, EmailVerifyModal, ZIP_FALLBACK_URL, useAuth, type AuthApi } from "./webauth";
import { TrimToolbar } from "./TrimToolbar";
import { VERBOSE_ZH_SAMPLE } from "./samples";
import { SiteFooterLinks } from "./SeoCalculatorPage";
import { PrefsProvider, usePrefs } from "./prefs";
import { SEO_PAGES, findSeoPage } from "./seo-pages";
import { SeoCalculatorPage } from "./SeoCalculatorPage";

function useDebounced(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function priceSummary(model: ModelSpec, side: "inputPerMillion" | "outputPerMillion", language: Language, currency: CurrencyCode): string {
  return model.schedules
    .map((schedule) => {
      const body = schedule.tiers
        .map((tier) => {
          const amount = formatMoney(tier[side], currency);
          const label = localizeLabel(tier.label, language);
          const suffix = tier.maxInputTokens == null && schedule.tiers.length === 1 ? "" : ` ${label}`;
          return `${amount}${suffix}`;
        })
        .join(" / ");
      const scheduleLabel = localizeLabel(schedule.label, language);
      if (!scheduleLabel) return body;
      return language === "zh" ? `${body}（${scheduleLabel}）` : `${body} (${scheduleLabel})`;
    })
    .join(" → ");
}

export function App({ initialPath }: { initialPath?: string } = {}) {
  const path = initialPath ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  const seoPage = findSeoPage(path);
  return (
    <PrefsProvider>
      {seoPage ? <SeoCalculatorPage page={seoPage} /> : <Shell />}
    </PrefsProvider>
  );
}

const DOWNLOAD = CWS_URL;
const CWS_LINK = { target: "_blank", rel: "noopener noreferrer" } as const;
const PLATFORMS = ["ChatGPT", "Claude", "Gemini", "Grok", "DeepSeek", "Perplexity", "Poe"] as const;
const CLIENT_ID_KEY = "tc_client_id";
const STATS_POLL_MS = 15_000;


function Shell() {
  const { prefs } = usePrefs();
  const text = copy(prefs.language);
  const statsApi = useLiveStats();
  const authApi = useAuth(prefs, statsApi.refreshSoon);
  return (
    <>
      <a className="skip" href="#try">{text.skip}</a>
      <Header authApi={authApi} />
      <main>
        <Hero statsApi={statsApi} authApi={authApi} />
        <UnifiedCalculator authApi={authApi} />
        <Install authApi={authApi} />
        <SavingsCardSection authApi={authApi} />
        <SubscriptionPricing authApi={authApi} />
        <Pricing />
        <Feedback authApi={authApi} />
      </main>
      <Footer />
      {authApi.modalOpen ? <EmailVerifyModal authApi={authApi} /> : null}
    </>
  );
}

/* ---------- Live stats (Cloudflare Worker + D1, real counts only) ---------- */

interface LiveStats {
  totalUsers: number;
  activeUsers: number;
  totalDownloads: number;
  updatedAt: string;
}

function parseStats(data: unknown): LiveStats | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const nums = [d.totalUsers, d.activeUsers, d.totalDownloads];
  if (!nums.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  return {
    totalUsers: d.totalUsers as number,
    activeUsers: d.activeUsers as number,
    totalDownloads: d.totalDownloads as number,
    updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : "",
  };
}

function getClientId(): string | null {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const fresh = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : null;
    if (fresh) localStorage.setItem(CLIENT_ID_KEY, fresh);
    return fresh;
  } catch {
    return null;
  }
}

function useLiveStats() {
  const [stats, setStats] = useState<LiveStats | null>(null);
  const [live, setLive] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/stats", { cache: "no-store", headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(String(res.status));
      const next = parseStats(await res.json());
      if (next) {
        setStats(next);
        setLive(true);
      }
    } catch {
      setLive(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const clientId = getClientId();
        const res = await fetch("/api/visit", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(clientId ? { clientId } : {}),
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { clientId?: string };
        const next = parseStats(data);
        if (data.clientId && !clientId) {
          try { localStorage.setItem(CLIENT_ID_KEY, data.clientId); } catch { /* ignore */ }
        }
        if (!cancelled && next) {
          setStats(next);
          setLive(true);
        }
      } catch {
        if (!cancelled) void refresh();
      }
    })();
    const timer = window.setInterval(() => void refresh(), STATS_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const refreshSoon = useCallback(() => {
    window.setTimeout(() => void refresh(), 1500);
  }, [refresh]);

  return { stats, live, refreshSoon };
}

type StatsApi = ReturnType<typeof useLiveStats>;



function Header({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const text = copy(prefs.language);
  return (
    <header className="nav">
      <div className="nav-inner">
        <a className="brand" href="#top">
          <img src="/favicon.svg" width="28" height="28" alt="" />
          <span>Token Counter</span>
        </a>
        <nav aria-label="Primary">
          <a href="#try">{text.nav.tryLive}</a>
          <a href="#install">{text.nav.install}</a>
          <a href="#pricing">{text.nav.pricing}</a>
          <a href="#rates">{prefs.language === "zh" ? "模型单价" : "Rates"}</a>
          <a href="#feedback">{text.nav.feedback}</a>
        </nav>
        <div className="nav-end">
          <HeaderPrefs />
          <a className="btn btn-sm" href={DOWNLOAD} {...CWS_LINK} onClick={authApi.handleDownloadClick} id="nav-download">{text.nav.download}</a>
        </div>
      </div>
    </header>
  );
}

/** Compact language + currency controls in the top-right. Keeps the #preferences anchor used by the extension popup. */
function HeaderPrefs() {
  const { prefs, synced, setLanguage, setCurrency } = usePrefs();
  const text = copy(prefs.language);
  return (
    <div className="nav-prefs" id="preferences" title={text.prefs.syncNote}>
      <select
        id="section-language"
        className="nav-select"
        aria-label={text.languageLabel}
        value={prefs.language}
        onChange={(event) => setLanguage(event.target.value === "zh" ? "zh" : "en")}
      >
        <option value="en">English</option>
        <option value="zh">简体中文</option>
      </select>
      <select
        id="section-currency"
        className="nav-select"
        aria-label={text.currencyLabel}
        value={prefs.currency}
        onChange={(event) => setCurrency(event.target.value as CurrencyCode)}
      >
        {CURRENCIES.map((item) => (
          <option key={item.code} value={item.code}>{item.switcherLabel}</option>
        ))}
      </select>
      {synced ? <span className="nav-synced" title={text.synced} aria-label={text.synced}>✓</span> : null}
    </div>
  );
}

function formatCount(value: number | undefined, language: Language): string {
  if (value == null) return "—";
  return new Intl.NumberFormat(language === "zh" ? "zh-CN" : "en-US").format(value);
}

function LiveStatsBar({ statsApi }: { statsApi: StatsApi }) {
  const { prefs } = usePrefs();
  const t = copy(prefs.language).stats;
  const { stats, live } = statsApi;
  return (
    <div className="live-stats" role="group" aria-label={t.label} aria-live="polite" data-live={live ? "true" : "false"}>
      <div className="live-stat">
        <span className="live-label">
          <span className={"pulse" + (live ? " on" : "")} aria-hidden="true" />
          {t.users}
        </span>
        <strong className="live-value" id="stat-users">{formatCount(stats?.totalUsers, prefs.language)}</strong>
        <span className="live-sub" id="stat-active">
          {stats ? formatCount(stats.activeUsers, prefs.language) + " " + t.active : t.loading}
        </span>
      </div>
      <div className="live-divider" aria-hidden="true" />
      <div className="live-stat">
        <span className="live-label">{t.downloads}</span>
        <strong className="live-value" id="stat-downloads">{formatCount(stats?.totalDownloads, prefs.language)}</strong>
        <span className="live-sub">{t.downloadsSub}</span>
      </div>
    </div>
  );
}

const HERO_DEMO_MODELS = [
  { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", provider: "openai" as const },
  { id: "claude-fable-5-2", name: "Claude Fable 5.2", provider: "anthropic" as const },
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", provider: "google" as const },
] as const;

function HeroShowcase() {
  const { prefs } = usePrefs();
  const zh = prefs.language === "zh";
  const [modelIdx, setModelIdx] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const sampleText = zh
    ? "帮我把这份产品发布说明改写得更精炼，保留核心功能、上线日期 2026-12-23 与升级要点，控制在 120 字以内。"
    : "Summarize our Q4 product release note into 4 crisp bullets, keeping the launch date 2026-12-23 and key API changes under 100 words.";
  const activeModel = HERO_DEMO_MODELS[modelIdx];
  const rows = useMemo(() => compareCosts({ text: sampleText, outputTokens: 0, featuredOnly: false }), [sampleText]);
  const row = rows.find((r) => r.modelId === activeModel.id) ?? rows[0];

  return (
    <div className="hero-showcase" aria-label={zh ? "全网页悬浮插件实时演示" : "Live floating extension preview"}>
      <div className="showcase-bar">
        <span className="showcase-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="showcase-url">{zh ? "任意网页 · Notion / Gmail / ChatGPT / X" : "Any website · Notion / Gmail / ChatGPT / X"}</span>
        <span className="showcase-shortcut">Alt+Shift+T</span>
      </div>
      <div className="showcase-body">
        <div className="showcase-editor">
          <p className="showcase-editor-label">{zh ? "正在输入…" : "Typing in any input box…"}</p>
          <p className="showcase-editor-text">{sampleText}<span className="showcase-caret" aria-hidden="true" /></p>
        </div>
        {collapsed ? (
          <button
            type="button"
            className="showcase-edge-tab"
            onClick={() => setCollapsed(false)}
            title={zh ? "点击展开悬浮胶囊" : "Expand floating pill"}
          >
            <img src="/favicon.svg" width="16" height="16" alt="" />
          </button>
        ) : (
          <div className="showcase-pill" role="status">
            <img src="/favicon.svg" width="18" height="18" alt="" />
            <strong className="showcase-pill-count">{formatTokens(row?.inputTokens ?? 28)} tok</strong>
            <span className="showcase-pill-cost">≈ {formatMoney(row?.inputCostUsd ?? 0.0002, prefs.currency)}</span>
            <button
              type="button"
              className="showcase-pill-model"
              onClick={() => setModelIdx((i) => (i + 1) % HERO_DEMO_MODELS.length)}
              title={zh ? "点击切换计费模型" : "Click to switch model"}
            >
              {activeModel.name} ▾
            </button>
            <button
              type="button"
              className="showcase-pill-icon"
              onClick={() => setCollapsed(true)}
              aria-label={zh ? "收起到边缘" : "Collapse to edge"}
              title={zh ? "收起到边缘" : "Collapse to edge"}
            >–</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Hero({ statsApi, authApi }: { statsApi: StatsApi; authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const text = copy(prefs.language);
  const zh = prefs.language === "zh";
  return (
    <section className="hero" id="top">
      <p className="eyebrow"><span className="eyebrow-dot" aria-hidden="true" />{text.hero.kicker} {VERIFIED_ON}</p>
      <h1>{text.hero.titleLead}{zh ? "" : " "}<span className="h1-muted">{text.hero.titleRest}</span></h1>
      <p className="lede">{text.hero.lede}</p>
      <div className="cta">
        <a className="btn btn-lg" href={DOWNLOAD} {...CWS_LINK} onClick={authApi.handleDownloadClick} id="hero-download">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v8m0 0 3.2-3.2M8 10 4.8 6.8M2.5 13.5h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {text.hero.download}
        </a>
        <a className="btn btn-lg btn-ghost" href="#try">{text.hero.try}</a>
      </div>
      <p className="hero-edge-note">{text.hero.edgeNote}</p>
      <HeroShowcase />
      <LiveStatsBar statsApi={statsApi} />
      {authApi.session ? (
        <div className="account-chip" id="account-chip">
          <span className="account-email"><span className="account-dot" aria-hidden="true" />{authApi.session.email}</span>
          <span className="account-saved">
            {text.auth.savedLabel}: {formatTokens(authApi.session.savings?.totalTokens ?? 0)} tokens ({formatMoney(authApi.session.savings?.totalUsd ?? 0, prefs.currency)})
          </span>
          <button type="button" className="account-btn" onClick={() => void authApi.sendPreview()} disabled={authApi.previewBusy} id="web-send-preview">
            {authApi.previewBusy ? text.auth.sendingPreview : text.auth.sendPreview}
          </button>
          <button type="button" className="account-btn" onClick={authApi.signOut} id="web-sign-out">{text.auth.signOut}</button>
          {authApi.previewMsg ? <span className={"account-msg" + (authApi.previewMsg.err ? " err" : "")}>{authApi.previewMsg.text}</span> : null}
        </div>
      ) : null}
      <p className="platforms">
        {PLATFORMS.map((name, i) => (
          <span key={name}>{i > 0 ? <i aria-hidden="true">·</i> : null}{name}</span>
        ))}
      </p>
      <p className="hero-note">{text.hero.points.join("  ·  ")}</p>
    </section>
  );
}


function renderSavingsCardPng(opts: {
  title: string;
  monthLabel: string;
  tokensText: string;
  tokensLabel: string;
  moneyText: string;
  moneyLabel: string;
  trimsText: string;
  trimsLabel: string;
  badge: string;
}): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d")!;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#120c3a");
  bg.addColorStop(0.55, "#1e1b4b");
  bg.addColorStop(1, "#312e81");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Decorative glow
  const glow = ctx.createRadialGradient(980, 120, 20, 980, 120, 420);
  glow.addColorStop(0, "rgba(129, 140, 248, 0.35)");
  glow.addColorStop(1, "rgba(129, 140, 248, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);

  // Outer card frame
  ctx.strokeStyle = "rgba(199, 210, 254, 0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(48, 48, 1104, 534, 28);
  ctx.stroke();

  // Brand + Badge
  ctx.fillStyle = "#c7d2fe";
  ctx.font = "600 24px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("Token Counter", 96, 116);

  ctx.fillStyle = "rgba(99, 102, 241, 0.35)";
  ctx.beginPath();
  ctx.roundRect(850, 84, 256, 42, 21);
  ctx.fill();
  ctx.fillStyle = "#e0e7ff";
  ctx.font = "600 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(opts.badge, 978, 111);
  ctx.textAlign = "left";

  // Title + Month
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 46px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(opts.title, 96, 196);

  ctx.fillStyle = "#a5b4fc";
  ctx.font = "500 24px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(opts.monthLabel, 96, 238);

  // Three metric tiles
  const tiles = [
    { label: opts.tokensLabel, value: opts.tokensText },
    { label: opts.moneyLabel, value: opts.moneyText },
    { label: opts.trimsLabel, value: opts.trimsText },
  ];
  tiles.forEach((tile, idx) => {
    const x = 96 + idx * 344;
    const y = 286;
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.beginPath();
    ctx.roundRect(x, y, 316, 184, 20);
    ctx.fill();
    ctx.strokeStyle = "rgba(199, 210, 254, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#c7d2fe";
    ctx.font = "500 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(tile.label, x + 28, y + 52);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 44px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(tile.value, x + 28, y + 126);
  });

  // Footer URL
  ctx.fillStyle = "#a5b4fc";
  ctx.font = "600 22px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("tokencounter.chuzoly.com", 96, 540);
  ctx.fillStyle = "rgba(199, 210, 254, 0.65)";
  ctx.font = "400 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("ChatGPT · Claude · Gemini · Grok · DeepSeek · Perplexity · Poe", 1104, 540);

  return canvas.toDataURL("image/png");
}

function SavingsCardSection({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const t = copy(prefs.language).savingsCard;
  const s = authApi.session?.savings;
  const isVerified = Boolean(authApi.session);
  const monthKey = s?.monthKey || new Date().toISOString().slice(0, 7);
  const tokens = isVerified ? (s?.monthTokens ?? 0) : 42800;
  const usd = isVerified ? (s?.monthUsd ?? 0) : 1.28;
  const trims = isVerified ? (s?.monthTrims ?? 0) : 34;

  const tokensText = formatTokens(tokens);
  const moneyText = formatMoney(usd, prefs.currency);
  const trimsText = formatTokens(trims);
  const badge = isVerified ? t.verifiedBadge : t.sampleBadge;

  function downloadPng() {
    const dataUrl = renderSavingsCardPng({
      title: t.cardTitle,
      monthLabel: monthKey,
      tokensText,
      tokensLabel: t.tokensLabel,
      moneyText,
      moneyLabel: t.moneyLabel,
      trimsText,
      trimsLabel: t.trimsLabel,
      badge,
    });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `token-counter-savings-${monthKey}.png`;
    document.body.append(a);
    a.click();
    a.remove();
  }

  const tweetUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(t.tweet(tokensText, moneyText, trimsText))}`;

  return (
    <section className="section savings-showcase" id="savings-card">
      <div className="section-head">
        <p className="eyebrow">{t.kicker}</p>
        <h2>{t.title}</h2>
        <p className="sandbox-sub">{t.sub}</p>
      </div>
      <div className="report-card">
        <div className="report-card-head">
          <span className="report-brand">
            <img src="/favicon.svg" width="24" height="24" alt="" />
            <span>Token Counter · {monthKey}</span>
          </span>
          <span className="report-badge">{badge}</span>
        </div>
        <h3>{t.cardTitle}</h3>
        <div className="report-metrics">
          <div>
            <span>{t.tokensLabel}</span>
            <strong>{tokensText}</strong>
          </div>
          <div>
            <span>{t.moneyLabel}</span>
            <strong>{moneyText}</strong>
          </div>
          <div>
            <span>{t.trimsLabel}</span>
            <strong>{trimsText}</strong>
          </div>
        </div>
        <div className="report-foot">
          <span>tokencounter.chuzoly.com</span>
          <div className="report-actions">
            <button type="button" className="btn btn-sm" onClick={downloadPng} id="download-savings-png">
              {t.downloadPng}
            </button>
            <a className="btn btn-sm btn-ghost-dark" href={tweetUrl} target="_blank" rel="noopener noreferrer" id="share-savings-x">
              {t.shareX}
            </a>
          </div>
        </div>
      </div>
      {!isVerified ? (
        <p className="report-verify-note">
          <button type="button" className="link-btn" onClick={() => authApi.openVerify()}>
            {t.verifyCta} →
          </button>
        </p>
      ) : null}
    </section>
  );
}

function UnifiedCalculator({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const text = copy(prefs.language);
  const t = text.sandbox;
  const zh = prefs.language === "zh";
  const [value, setValue] = useState<string>(() => (prefs.language === "zh" ? VERBOSE_ZH_SAMPLE : t.sampleEnText));
  const [outputTokens, setOutputTokens] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [activeId, setActiveId] = useState("gpt-6.3-astra");
  const [clipMessage, setClipMessage] = useState("");
  const debounced = useDebounced(value, 80);
  const measured = useMemo(() => measurePrompt(debounced), [debounced]);
  const rows = useMemo(
    () => compareCosts({ text: debounced, outputTokens, featuredOnly: !showAll }),
    [debounced, outputTokens, showAll],
  );

  async function pastePrompt() {
    setClipMessage("");
    try {
      const clip = await navigator.clipboard.readText();
      setValue(clip);
    } catch {
      setClipMessage(text.calc.clipError);
    }
  }

  return (
    <section className="section panel" id="try">
      <span id="calculator" className="anchor-alias" aria-hidden="true" />
      <div className="section-head">
        <p className="eyebrow">{t.kicker}</p>
        <h2>{t.title}</h2>
        <p className="sandbox-sub">{t.sub}</p>
      </div>
      <div className="presets">
        <button type="button" className={value === t.sampleEnText ? "on" : ""} onClick={() => setValue(t.sampleEnText)} id="try-sample-en">
          {t.sampleEn}
        </button>
        <button type="button" className={value === VERBOSE_ZH_SAMPLE ? "on" : ""} onClick={() => setValue(VERBOSE_ZH_SAMPLE)} id="try-sample-zh">
          {t.sampleZh}
        </button>
        {PROMPT_PRESETS.filter((p) => p.id === "mix" || p.id === "code").map((preset) => (
          <button key={preset.id} type="button" className={value === preset.text ? "on" : ""} onClick={() => setValue(preset.text)}>
            {text.presets[preset.id] ?? preset.label}
          </button>
        ))}
      </div>
      <label className="editor-label" htmlFor="try-prompt">{text.calc.prompt}</label>
      <textarea
        id="try-prompt"
        className="sandbox-input"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        spellCheck={false}
        rows={5}
      />
      <TrimToolbar
        authApi={authApi}
        text={value}
        onText={setValue}
        onReset={() => setValue(zh ? VERBOSE_ZH_SAMPLE : t.sampleEnText)}
        idPrefix="try"
        onSignIn={authApi.openVerify}
      />
      <div className="calc-actions">
        <button type="button" className="btn ghost" onClick={() => void pastePrompt()}>{text.calc.paste}</button>
        <button type="button" className="btn ghost" onClick={() => setValue("")}>{text.calc.clear}</button>
        <label>
          {text.calc.output}
          <input
            type="number"
            min={0}
            step={1}
            value={outputTokens}
            onChange={(event) => setOutputTokens(Math.max(0, Math.round(Number(event.target.value) || 0)))}
          />
          tokens
        </label>
        <label className="check"><input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} /> {text.calc.showAll}</label>
      </div>
      {clipMessage ? <p className="clip-note">{clipMessage}</p> : null}
      <div className="live-strip">
        <div className="meters">
          <article>
            <span>{text.calc.chars}</span>
            <strong>{formatTokens(measured.characters)}</strong>
          </article>
          <article>
            <span>{text.calc.openai}</span>
            <strong>{formatTokens(measured.byProvider.openai.tokens)}</strong>
          </article>
          <article>
            <span>{text.calc.claude}</span>
            <strong>{formatTokens(measured.byProvider.anthropic.tokens)}</strong>
          </article>
          <article>
            <span>{text.calc.gemini}</span>
            <strong>{formatTokens(measured.byProvider.google.tokens)}</strong>
          </article>
        </div>
      </div>
      <div className="table-wrap" role="region" aria-label={text.calc.caption} tabIndex={0}>
        <table>
          <caption>{text.calc.caption} {VERIFIED_ON}</caption>
          <thead>
            <tr>
              <th>{text.calc.model}</th>
              <th>{text.calc.tokens}</th>
              <th>{text.calc.inputCost}</th>
              <th>{text.calc.roundTrip}</th>
              <th>{text.calc.tier}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.modelId} className={row.modelId === activeId ? "active" : ""} onClick={() => setActiveId(row.modelId)}>
                <td>
                  <strong>{row.modelName}</strong>
                  <small>{PROVIDER_LABELS[row.provider]} · {localizeAccuracy(row.accuracyLabel, prefs.language)}</small>
                </td>
                <td>{formatTokens(row.inputTokens)}</td>
                <td>{formatMoney(row.inputCostUsd, prefs.currency)}</td>
                <td>{formatMoney(row.totalCostUsd, prefs.currency)}</td>
                <td title={localizeWarning(row.warning, prefs.language) ?? undefined}>
                  {localizeLabel(row.scheduleLabel, prefs.language) || localizeLabel(row.tierLabel, prefs.language)}
                  {row.warning ? ` · ${text.calc.unpublished}` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Install({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const text = copy(prefs.language).install;
  return (
    <section className="section install" id="install">
      <div className="section-head">
        <p className="eyebrow">{text.kicker}</p>
        <h2>{text.title}</h2>
      </div>
      <ol className="steps">
        {text.steps.map((step, index) => (
          <li key={step.title}>
            <span className="step-no">{String(index + 1).padStart(2, "0")}</span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="install-foot">
        <a className="btn" href={DOWNLOAD} {...CWS_LINK} onClick={authApi.handleDownloadClick}>{copy(prefs.language).hero.download}</a>
        <p className="store-note">
          {text.store}{" "}
          <a className="zip-fallback" href={ZIP_FALLBACK_URL} download>{text.zipFallback}</a>
        </p>
      </div>
    </section>
  );
}

function formatPlanAmount(usd: number, currency: CurrencyCode): string {
  const spec = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  const converted = usd * spec.perUsd;
  const formatted = converted.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${spec.symbol}${formatted}`;
}

function SubscriptionPricing({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const t = copy(prefs.language).plans;
  const [interval, setInterval] = useState<"month" | "year">("year");
  const [banner, setBanner] = useState<"success" | "canceled" | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const status = params.get("checkout");
      if (status === "success" || status === "canceled") {
        setBanner(status);
      }
    } catch { /* ignore */ }
  }, []);

  const isPro = Boolean(authApi.session?.isPro);
  const proUsd = interval === "year" ? PRO_YEARLY_USD : PRO_MONTHLY_USD;
  const equivMonthlyUsd = PRO_YEARLY_USD / 12;
  const usdLabel = interval === "year" ? "$19.00" : "$2.99";
  const intervalSuffix = interval === "year" ? t.perYear : t.perMonth;
  const renewDate = authApi.session?.proCurrentPeriodEnd
    ? new Date(authApi.session.proCurrentPeriodEnd).toLocaleDateString(prefs.language === "zh" ? "zh-CN" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;
  const remaining = authApi.session?.trimsRemaining;

  return (
    <section className="section plans" id="pricing">
      <div className="plans-head">
        <div className="section-head">
          <p className="eyebrow">{t.kicker}</p>
          <h2>{t.title}</h2>
          <p>{t.lede}</p>
        </div>
        <div className="billing-toggle" role="group" aria-label={t.kicker}>
          <button
            type="button"
            className={interval === "month" ? "on" : ""}
            onClick={() => setInterval("month")}
            id="billing-toggle-month"
          >
            {t.monthly}
          </button>
          <button
            type="button"
            className={interval === "year" ? "on" : ""}
            onClick={() => setInterval("year")}
            id="billing-toggle-year"
          >
            {t.yearly}
            <span className="save-pill">{t.saveBadge}</span>
          </button>
        </div>
      </div>

      {banner ? (
        <div className={`checkout-banner ${banner}`} role="status" id="checkout-banner">
          <div>
            <strong>{banner === "success" ? t.checkoutSuccessTitle : t.checkoutCanceledTitle}</strong>
            <span>{banner === "success" ? t.checkoutSuccessBody : t.checkoutCanceledBody}</span>
          </div>
          <button type="button" aria-label="Dismiss" onClick={() => setBanner(null)}>×</button>
        </div>
      ) : null}

      <div className="plan-grid">
        <article className="plan-card" id="plan-free">
          <div className="plan-top">
            <h3>{t.freeName}</h3>
            {authApi.session && !isPro ? <span className="plan-badge">{t.freeCurrent}</span> : null}
          </div>
          <p className="plan-tag">{t.freeTag}</p>
          <div className="plan-price-row">
            <span className="plan-price">{formatPlanAmount(0, prefs.currency)}</span>
            <span className="plan-interval">{t.perMonth}</span>
          </div>
          <p className="plan-equiv">&nbsp;</p>
          <p className="plan-usd-note">&nbsp;</p>
          <ul className="plan-list">
            {t.freeFeatures.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="plan-actions">
            <a className="btn btn-ghost" href={DOWNLOAD} {...CWS_LINK} onClick={authApi.handleDownloadClick}>
              {t.freeCta}
            </a>
            {authApi.session && !isPro && typeof remaining === "number" ? (
              <p className="plan-meta">{t.quotaNote(remaining, FREE_MONTHLY_TRIM_LIMIT)}</p>
            ) : null}
          </div>
        </article>

        <article className="plan-card pro" id="plan-pro">
          <div className="plan-top">
            <h3>{t.proName}</h3>
            <span className={`plan-badge${isPro ? " active" : ""}`}>
              {isPro ? t.proActiveBadge : t.proBadge}
            </span>
          </div>
          <p className="plan-tag">{t.proTag}</p>
          <div className="plan-price-row">
            <span className="plan-price" id="pro-price-display">{formatPlanAmount(proUsd, prefs.currency)}</span>
            <span className="plan-interval">{intervalSuffix}</span>
          </div>
          <p className="plan-equiv">
            {interval === "year"
              ? `${t.equivPrefix} ${formatPlanAmount(equivMonthlyUsd, prefs.currency)} ${t.perMonth} · ${t.saveBadge}`
              : "\u00a0"}
          </p>
          <p className="plan-usd-note">{t.usdBillingNote(usdLabel, intervalSuffix)}</p>
          <ul className="plan-list">
            {t.proFeatures.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="plan-actions">
            {isPro ? (
              <>
                <button
                  type="button"
                  className="btn"
                  id="pro-manage-btn"
                  disabled={authApi.portalBusy}
                  onClick={() => void authApi.openBillingPortal()}
                >
                  {authApi.portalBusy ? t.manageBillingBusy : t.manageBilling}
                </button>
                {renewDate ? <p className="plan-meta">{t.proRenews(renewDate)}</p> : null}
              </>
            ) : (
              <button
                type="button"
                className="btn"
                id="pro-upgrade-btn"
                disabled={authApi.checkoutBusy}
                onClick={() => authApi.startCheckout(interval)}
              >
                {authApi.checkoutBusy ? t.proCtaBusy : t.proCta}
              </button>
            )}
            {authApi.billingErr ? <p className="plan-err" role="alert">{authApi.billingErr}</p> : null}
          </div>
        </article>
      </div>
    </section>
  );
}

const POPULAR_RATE_IDS = new Set([
  "gpt-6.3-astra",
  "gpt-5.4-mini",
  "gpt-4o",
  "gpt-4o-mini",
  "claude-fable-5-2",
  "claude-sonnet-5-5",
  "gemini-4-carbon",
  "gemini-3.8-flash",
]);

function cleanModelNote(note: string | undefined, language: Language): string {
  const localized = localizeNote(note, language);
  if (!localized) return "—";
  const cleaned = localized
    .replace(/Short-context price[^.]*\.?\s*/gi, "")
    .replace(/短上下文价格[^。]*。?\s*/g, "")
    .trim();
  return cleaned || "—";
}

function Pricing() {
  const { prefs } = usePrefs();
  const text = copy(prefs.language);
  const [provider, setProvider] = useState<"all" | Provider>("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const needle = query.trim().toLowerCase();
  const filteredRows = MODELS.filter((model) => {
    if (provider !== "all" && model.provider !== provider) return false;
    if (!needle) return true;
    return `${model.name} ${model.id} ${PROVIDER_LABELS[model.provider]}`.toLowerCase().includes(needle);
  });
  const canCollapse = provider === "all" && !needle;
  const visibleRows = canCollapse && !expanded
    ? filteredRows.filter((m) => POPULAR_RATE_IDS.has(m.id))
    : filteredRows;

  return (
    <section className="section pricing" id="rates">
      <div className="section-head">
        <p className="eyebrow">{text.pricing.kicker} {VERIFIED_ON}</p>
        <h2>{text.pricing.title}</h2>
        <p>{text.pricing.lede}</p>
      </div>
      <div className="filters">
        {(["all", "openai", "anthropic", "google"] as const).map((item) => (
          <button key={item} type="button" className={provider === item ? "on" : ""} onClick={() => setProvider(item)}>
            {item === "all" ? text.pricing.all : PROVIDER_LABELS[item]}
          </button>
        ))}
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text.pricing.searchPlaceholder} aria-label={text.pricing.searchLabel} />
      </div>
      <div className="table-wrap" role="region" aria-label={text.pricing.caption} tabIndex={0}>
        <table>
          <caption>{text.pricing.caption} {VERIFIED_ON}</caption>
          <thead>
            <tr>
              {text.pricing.headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((model) => (
              <tr key={model.id}>
                <td><strong>{model.name}</strong><small>{PROVIDER_LABELS[model.provider]}</small></td>
                <td><code>{model.id}</code></td>
                <td>{priceSummary(model, "inputPerMillion", prefs.language, prefs.currency)}</td>
                <td>{priceSummary(model, "outputPerMillion", prefs.language, prefs.currency)}</td>
                <td>{formatContext(model, prefs.language)}</td>
                <td>{cleanModelNote(model.notes, prefs.language)}</td>
                <td><a href={model.modelPageUrl ?? model.sourceUrl}>{text.pricing.official}</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canCollapse ? (
        <div className="rates-toggle-row">
          <button type="button" className="btn btn-ghost btn-sm" id="toggle-all-rates" onClick={() => setExpanded((v) => !v)}>
            {expanded ? text.pricing.showLessBtn : text.pricing.showAllBtn(MODELS.length)}
          </button>
        </div>
      ) : null}
      <p className="rates-footnote">{text.pricing.footnote}</p>
      <p className="sources">
        <a href={PRICING_SOURCES.openai}>OpenAI</a>
        <a href={PRICING_SOURCES.anthropic}>Anthropic</a>
        <a href={PRICING_SOURCES.google}>Google</a>
      </p>
    </section>
  );
}

type FeedbackCategory = "feature" | "bug" | "pricing" | "other";
const FEEDBACK_CATEGORIES: FeedbackCategory[] = ["feature", "bug", "pricing", "other"];

type PendingFeedback = { category: FeedbackCategory; message: string };

function Feedback({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const t = copy(prefs.language).feedback;
  const session = authApi.session;
  const [category, setCategory] = useState<FeedbackCategory>("feature");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; err?: boolean } | null>(null);
  const pendingRef = useRef<PendingFeedback | null>(null);

  const send = useCallback(async (token: string, payload: PendingFeedback) => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify({ category: payload.category, message: payload.message, source: "web" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 401) {
        // Session expired: keep the draft, ask to verify again, then auto-submit.
        pendingRef.current = payload;
        authApi.signOut();
        authApi.openFeedbackVerify();
      } else if (res.status === 429 || data.error === "rate_limited") {
        setStatus({ text: t.errRate, err: true });
      } else if (!res.ok) {
        setStatus({ text: t.errGeneric, err: true });
      } else {
        setMessage("");
        setStatus({ text: t.sent });
      }
    } catch {
      setStatus({ text: t.errGeneric, err: true });
    } finally {
      setBusy(false);
    }
  }, [authApi, t]);

  // After an unverified visitor verifies from the feedback flow, submit their pending draft automatically.
  useEffect(() => {
    const pending = pendingRef.current;
    if (!session || !pending) return;
    pendingRef.current = null;
    void send(session.sessionToken, pending);
  }, [session, send]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      setStatus({ text: t.tooShort, err: true });
      return;
    }
    const payload = { category, message: trimmed };
    if (!session) {
      pendingRef.current = payload;
      setStatus(null);
      authApi.openFeedbackVerify();
      return;
    }
    void send(session.sessionToken, payload);
  }

  return (
    <section className="section feedback" id="feedback">
      <div className="section-head">
        <p className="eyebrow">{t.kicker}</p>
        <h2>{t.title}</h2>
        <p>{t.lede}</p>
      </div>
      <div className="feedback-card">
        <form className="feedback-form" id="feedback-form" onSubmit={submit} noValidate>
          <fieldset className="feedback-cats">
            <legend>{t.categoryLabel}</legend>
            {FEEDBACK_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`feedback-pill${category === c ? ' on' : ''}`}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {t.categories[c]}
              </button>
            ))}
          </fieldset>
          <label className="feedback-label" htmlFor="feedback-message">{t.messageLabel}</label>
          <textarea
            id="feedback-message"
            className="feedback-textarea"
            rows={5}
            maxLength={2000}
            placeholder={t.placeholder}
            value={message}
            onChange={(e) => { setMessage(e.target.value); if (status) setStatus(null); }}
          />
          <div className="feedback-actions">
            <button type="submit" className="btn" id="feedback-submit" disabled={busy}>
              {busy ? t.submitting : t.submit}
            </button>
            {session ? (
              <span className="feedback-user" id="feedback-verified">
                <span className="account-dot" aria-hidden="true" />
                <span>{t.verifiedAs} <strong>{session.email}</strong></span>
              </span>
            ) : null}
            <span className="feedback-count">{message.trim().length}/2000</span>
            {status ? <span className={`feedback-status${status.err ? ' err' : ''}`} role="status" id="feedback-status">{status.text}</span> : null}
          </div>
          <p className="feedback-privacy">{t.privacy}</p>
        </form>
      </div>
    </section>
  );
}

function Footer() {
  const { prefs } = usePrefs();
  return <SiteFooterLinks zh={prefs.language === "zh"} />;
}
