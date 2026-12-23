import { useEffect, useMemo, useState } from "react";
import {
  CURRENCIES,
  VERIFIED_ON,
  formatMoney,
  formatTokens,
  measurePrompt,
  type CurrencyCode,
  type Language,
} from "@token-counter/core";
import { usePrefs } from "./prefs";
import { SEO_PAGES, type SeoPageConfig } from "./seo-pages";
import { CWS_URL, EmailVerifyModal, trackInstallClick, useAuth } from "./webauth";
import { TrimToolbar } from "./TrimToolbar";
import { VERBOSE_ZH_SAMPLE } from "./samples";

export function SeoCalculatorPage({ page }: { page: SeoPageConfig }) {
  const { prefs, setLanguage, setCurrency } = usePrefs();
  const zh = prefs.language === "zh";
  const t = zh ? page.zh : page.en;
  const authApi = useAuth(prefs, () => {});

  const [sampleLang, setSampleLang] = useState<Language>(prefs.language);
  const [prompt, setPrompt] = useState(() => (prefs.language === "zh" ? page.zh.samplePrompt : page.en.samplePrompt));
  const [outputTokens, setOutputTokens] = useState(500);
  const [sampleKey, setSampleKey] = useState(0);

  useEffect(() => {
    setSampleLang(prefs.language);
    setPrompt(prefs.language === "zh" ? page.zh.samplePrompt : page.en.samplePrompt);
    setSampleKey((k) => k + 1);
  }, [page.slug, prefs.language, page.en.samplePrompt, page.zh.samplePrompt]);

  useEffect(() => {
    document.title = page.seo.title;
  }, [page.seo.title]);

  function loadSample(lang: Language) {
    setSampleLang(lang);
    setPrompt(lang === "zh" ? VERBOSE_ZH_SAMPLE : page.en.samplePrompt);
    setSampleKey((k) => k + 1);
  }

  const measured = useMemo(() => measurePrompt(prompt), [prompt]);
  const primaryTokens =
    page.providerFilter === "anthropic"
      ? measured.byProvider.anthropic.tokens
      : measured.byProvider.openai.tokens;

  const rows = useMemo(() => {
    return page.models.map((m) => {
      const inTokens =
        m.provider === "Anthropic"
          ? measured.byProvider.anthropic.tokens
          : m.provider === "Google"
            ? measured.byProvider.google.tokens
            : measured.byProvider.openai.tokens;
      const inUsd = (inTokens / 1_000_000) * m.inputPerMillionUsd;
      const outUsd = (outputTokens / 1_000_000) * m.outputPerMillionUsd;
      return {
        ...m,
        inTokens,
        inUsd,
        outUsd,
        totalUsd: inUsd + outUsd,
      };
    });
  }, [page.models, measured, outputTokens]);

  return (
    <div className="seo-page">
      <header className="nav">
        <div className="nav-inner">
          <a className="brand" href="/">
            <img src="/favicon.svg" width="28" height="28" alt="" />
            <span>Token Counter</span>
          </a>
          <nav aria-label="Primary">
            <a href="/">{zh ? "首页" : "Home"}</a>
            <a href="/#pricing">{zh ? "订阅方案" : "Pricing"}</a>
            <a href="/llm-cost-calculator">{zh ? "模型比价" : "Cost Calculator"}</a>
          </nav>
          <div className="nav-end">
            <div className="nav-prefs" id="preferences">
              <select
                className="nav-select"
                aria-label={zh ? "语言" : "Language"}
                value={prefs.language}
                onChange={(e) => setLanguage(e.target.value === "zh" ? "zh" : "en")}
              >
                <option value="en">English</option>
                <option value="zh">简体中文</option>
              </select>
              <select
                className="nav-select"
                aria-label={zh ? "货币" : "Currency"}
                value={prefs.currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.switcherLabel}
                  </option>
                ))}
              </select>
            </div>
            <a className="btn btn-sm" href={CWS_URL} target="_blank" rel="noopener noreferrer" onClick={() => trackInstallClick()}>{zh ? "安装" : "Install"}</a>
          </div>
        </div>
      </header>

      <main className="seo-main">
        <section className="seo-hero">
          <p className="eyebrow"><span className="eyebrow-dot" aria-hidden="true" />{t.badge}</p>
          <h1>{t.h1}</h1>
          <p className="lede">{t.lede}</p>
          <div className="seo-hero-actions">
            <a className="btn btn-lg" href={CWS_URL} target="_blank" rel="noopener noreferrer" onClick={() => trackInstallClick()}>
              {zh ? "一键安装到 Chrome（免费）" : "Add to Chrome — Free"}
            </a>
            <a className="btn btn-lg ghost" href="/#pricing">
              {zh ? "查看 Pro 方案" : "See Pro Plans"}
            </a>
          </div>
        </section>

        <section className="seo-panel seo-calc" id="calculator">
          <div className="sandbox-top seo-calc-top">
            <div className="sandbox-heading">
              <p className="eyebrow">{zh ? "在线计算器 · 免安装" : "Live calculator · no install"}</p>
              <h2>{zh ? "实时计算 Token、费用与 AI 精简" : "Live tokens, cost & AI Deep Trim"}</h2>
            </div>
            <div className="sandbox-samples" role="group" aria-label="Sample prompts">
              <button type="button" className={sampleLang === "en" ? "on" : ""} onClick={() => loadSample("en")} id="seo-sample-en">
                {zh ? "英文示例" : "English Sample"}
              </button>
              <button type="button" className={sampleLang === "zh" ? "on" : ""} onClick={() => loadSample("zh")} id="seo-sample-zh">
                简体中文示例
              </button>
            </div>
          </div>
          <div className="seo-calc-grid">
            <div className="seo-input-col">
              <label className="editor-label" htmlFor="seo-prompt-input">
                {zh ? "粘贴或输入你的提示词（Token 计数 100% 在浏览器本地完成）" : "Paste or type your prompt (token counting is 100% local in your browser)"}
              </label>
              <textarea
                id="seo-prompt-input"
                className="sandbox-input seo-textarea"
                rows={7}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                spellCheck={false}
              />
              <TrimToolbar
                key={page.slug + "-" + sampleKey}
                authApi={authApi}
                text={prompt}
                onText={setPrompt}
                onReset={() => loadSample(sampleLang)}
                provider={page.providerFilter === "anthropic" ? "anthropic" : "openai"}
                idPrefix="seo"
                onSignIn={authApi.openVerify}
              />
            </div>

            <div className="seo-metrics-col">
              <div className="seo-kpi-card">
                <span>{zh ? "实时 Token 数" : "Live Tokens"}</span>
                <strong>{formatTokens(primaryTokens)}</strong>
              </div>
              <div className="seo-kpi-card">
                <span>{zh ? "字符数" : "Characters"}</span>
                <strong>{measured.characters.toLocaleString()}</strong>
              </div>
              <div className="seo-kpi-card">
                <label htmlFor="seo-out-tokens">{zh ? "预计输出 Tokens" : "Expected Output Tokens"}</label>
                <input
                  id="seo-out-tokens"
                  type="number"
                  min={0}
                  max={200000}
                  step={100}
                  value={outputTokens}
                  onChange={(e) => setOutputTokens(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                />
              </div>
              <div className="seo-kpi-card">
                <span>{zh ? "最低预估请求费" : "Lowest Est. Request Cost"}</span>
                <strong>
                  {formatMoney(Math.min(...rows.map((r) => r.totalUsd)), prefs.currency)}
                </strong>
              </div>
            </div>
          </div>
        </section>

        <section className="seo-panel seo-table-wrap">
          <h2>{t.tableTitle}</h2>
          <p className="sub">{t.tableSub}</p>
          <div className="table-scroll">
            <table className="seo-table">
              <thead>
                <tr>
                  <th>{zh ? "模型" : "Model"}</th>
                  <th>{zh ? "上下文" : "Context"}</th>
                  <th>{zh ? "输入 / 1M" : "Input / 1M"}</th>
                  <th>{zh ? "输出 / 1M" : "Output / 1M"}</th>
                  <th>{zh ? "本次输入费" : "Prompt Cost"}</th>
                  <th>{zh ? "总预估费" : "Total Est."}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.name}>
                    <td>
                      <strong>{row.name}</strong>
                      <div className="row-sub">{row.provider} · {zh ? row.noteZh : row.noteEn}</div>
                    </td>
                    <td>{row.contextWindow}</td>
                    <td>{formatMoney(row.inputPerMillionUsd, prefs.currency)}</td>
                    <td>{formatMoney(row.outputPerMillionUsd, prefs.currency)}</td>
                    <td>{formatMoney(row.inUsd, prefs.currency)}</td>
                    <td><strong>{formatMoney(row.totalUsd, prefs.currency)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="seo-highlights">
          <h2>{t.highlightsTitle}</h2>
          <div className="seo-cards">
            {t.highlights.map((h) => (
              <article className="seo-card" key={h.title}>
                <h3>{h.title}</h3>
                <p>{h.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="seo-panel seo-faq">
          <h2>{t.faqTitle}</h2>
          <div className="faq-list">
            {t.faqs.map((item) => (
              <details className="faq-item" key={item.q} open>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="seo-panel seo-cta">
          <h2>{t.ctaTitle}</h2>
          <p>{t.ctaBody}</p>
          <div className="seo-hero-actions">
            <a className="btn" href={CWS_URL} target="_blank" rel="noopener noreferrer" onClick={() => trackInstallClick()}>
              {zh ? "一键安装到 Chrome（免费）" : "Add to Chrome — Free"}
            </a>
            <a className="btn ghost" href="/">
              {zh ? "返回 Token Counter 首页" : "Explore Token Counter Home"}
            </a>
          </div>
        </section>

        <section className="seo-crosslinks">
          <h2>{zh ? "更多免费 AI Token 计算器" : "More Free AI Token & Cost Calculators"}</h2>
          <div className="crosslink-grid">
            {SEO_PAGES.map((other) => (
              <a
                key={other.slug}
                href={other.path}
                className={"crosslink-card" + (other.slug === page.slug ? " current" : "")}
              >
                <strong>{zh ? other.shortLabelZh : other.shortLabelEn}</strong>
                <span>{other.path}</span>
              </a>
            ))}
          </div>
        </section>
      </main>

      <SiteFooterLinks zh={zh} />
      {authApi.modalOpen ? <EmailVerifyModal authApi={authApi} /> : null}
    </div>
  );
}

export function SiteFooterLinks({ zh }: { zh: boolean }) {
  return (
    <footer className="site-footer site-footer-cols">
      <div className="footer-col footer-about">
        <div className="footer-brand">
          <img src="/favicon.svg" width="22" height="22" alt="" />
          <span>Token Counter</span>
        </div>
        <p>
          {zh
            ? "在 ChatGPT、Claude、Gemini 等 AI 网页输入框旁实时显示 Token 与预估费用。"
            : "Live token counts and cost estimates beside the prompt box on ChatGPT, Claude, Gemini and more."}
        </p>
        <p className="footer-meta">{zh ? "定价核实日期：" : "Pricing verified "}{VERIFIED_ON}</p>
      </div>
      <div className="footer-col">
        <h3>{zh ? "产品" : "Product"}</h3>
        <a href="/#try">{zh ? "在线试玩" : "Try Live"}</a>
        <a href="/#calculator">{zh ? "计算器" : "Calculator"}</a>
        <a href="/#pricing">{zh ? "订阅方案" : "Pricing"}</a>
        <a href="/#install">{zh ? "安装插件" : "Install"}</a>
      </div>
      <div className="footer-col">
        <h3>{zh ? "模型计算器" : "Calculators"}</h3>
        {SEO_PAGES.map((p) => (
          <a key={p.slug} href={p.path}>{zh ? p.shortLabelZh : p.shortLabelEn}</a>
        ))}
      </div>
      <div className="footer-col">
        <h3>{zh ? "条款与支持" : "Legal"}</h3>
        <a href="/privacy">{zh ? "隐私政策" : "Privacy Policy"}</a>
        <a href="/#feedback">{zh ? "意见反馈" : "Feedback"}</a>
        <a href="/">{zh ? "首页" : "Home"}</a>
      </div>
    </footer>
  );
}
