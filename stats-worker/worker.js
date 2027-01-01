// Token Counter Worker — live stats, 6-digit email OTP auth, savings sync & monthly report emails.
// Bound to D1 database "token-counter-stats" (binding DB) and secret RESEND_API_KEY.
// Routes on chuzoly.com zone: tokencounter.chuzoly.com/api/*
// Cron Trigger: 0 1 1 * * (1st of every month at 01:00 UTC / 09:00 UTC+8)

import pricingCatalog from "../packages/core/src/pricing.json";
import { routeAdmin } from "./admin.js";

const SITE_URL = "https://tokencounter.chuzoly.com";
const AI_TRIM_MODELS = [
  "@cf/meta/llama-3.1-8b-instruct-fast",
  "@cf/meta/llama-3.1-8b-instruct",
  "@cf/meta/llama-3.2-3b-instruct",
  "@cf/qwen/qwen2.5-7b-instruct",
];
const AI_TRIM_MAX_CHARS = 24000;
const ZIP_URL = "https://tokencounter.chuzoly.com/downloads/token-counter-extension-v1.0.0.zip";
const MAIL_FROM = "Token Counter <noreply@chuzoly.com>";
const ACTIVE_WINDOW_MS = 5 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const OTP_HOURLY_MAX = 10;
const OTP_MAX_ATTEMPTS = 5;
const PREVIEW_COOLDOWN_MS = 5 * 60 * 1000;
const FEEDBACK_COOLDOWN_MS = 30 * 1000;
const FEEDBACK_HOURLY_MAX = 5;
const FEEDBACK_CATEGORIES = new Set(["bug", "feature", "pricing", "other"]);
const FREE_MONTHLY_TRIM_LIMIT = 6;
const STRIPE_PRODUCT_ID = "prod_VphGJWyBD3JjSn";
const STRIPE_PRICE_MONTHLY = "price_1UqA2r5x09hsqecuhVx96EmO";
const STRIPE_PRICE_YEARLY = "price_1UqA2t5x09hsqecuFdbianEW";
const STRIPE_PAYMENT_LINK_MONTHLY = "https://buy.stripe.com/7sY6oA63Hdy6fZHh115c405";
const STRIPE_PAYMENT_LINK_YEARLY = "https://buy.stripe.com/dRm3co9fTalUfZH6mn5c406";
const STRIPE_WEBHOOK_TOLERANCE_SEC = 300;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CODE_RE = /^[0-9]{6}$/;

const ALLOWED_ORIGINS = new Set([
  "https://tokencounter.chuzoly.com",
  "https://token-counter-bc6.pages.dev",
]);

const FX_RATES = {
  USD: { symbol: "$", perUsd: 1 },
  MYR: { symbol: "RM", perUsd: 4.1825 },
  CNY: { symbol: "¥", perUsd: 6.7051 },
  EUR: { symbol: "€", perUsd: 0.93362 },
  GBP: { symbol: "£", perUsd: 0.78282 },
  SGD: { symbol: "S$", perUsd: 1.3017 },
  JPY: { symbol: "JP¥", perUsd: 161.19 },
};

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (/^chrome-extension:\/\/[a-p]{32}$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin");
  const h = { Vary: "Origin" };
  if (isAllowedOrigin(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}

function json(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(request),
    },
  });
}

function htmlResponse(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function escHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function normalizeEmail(raw) {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function normalizeLanguage(raw) {
  return raw === "zh" ? "zh" : "en";
}

function normalizeCurrency(raw) {
  return typeof raw === "string" && Object.prototype.hasOwnProperty.call(FX_RATES, raw) ? raw : "USD";
}

function cleanCode(raw) {
  return String(raw ?? "")
    .replace(/[\s\u00a0\u3000-]/g, "")
    .replace(/[０-９]/g, (d) => String(d.charCodeAt(0) - 0xff10));
}

function generateLoginCode() {
  const LIMIT = Math.floor(0x100000000 / 1000000) * 1000000;
  const a = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(a);
    if (a[0] < LIMIT) return String(a[0] % 1000000).padStart(6, "0");
  }
}

function randomHex(byteLen = 32) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(input) {
  const data = new TextEncoder().encode(String(input));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function currentMonthKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function previousMonthKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1));
  return currentMonthKey(d);
}

function formatMoney(usd, currency = "USD") {
  const code = normalizeCurrency(currency);
  const spec = FX_RATES[code] || FX_RATES.USD;
  const converted = (Number(usd) || 0) * spec.perUsd;
  const abs = Math.abs(converted);
  const digits = code === "JPY" ? 0 : 2;
  const text = abs.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const roundsToZero = Number(abs.toFixed(digits)) === 0;
  const sign = converted < 0 && !roundsToZero ? "-" : "";
  return `${sign}${spec.symbol}${text}`;
}

function formatInt(n) {
  return Math.max(0, Math.round(Number(n) || 0)).toLocaleString("en-US");
}

async function readJsonBody(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

async function readStats(db) {
  const now = Date.now();
  const row = await db
    .prepare(
      "SELECT (SELECT COUNT(*) FROM visitors) AS total_users, " +
        "(SELECT COUNT(*) FROM visitors WHERE last_seen >= ?1) AS active_users, " +
        "(SELECT COALESCE((SELECT value FROM counters WHERE key = 'downloads'), 0)) AS downloads",
    )
    .bind(now - ACTIVE_WINDOW_MS)
    .first();
  return {
    totalUsers: Number(row?.total_users ?? 0),
    activeUsers: Number(row?.active_users ?? 0),
    totalDownloads: Number(row?.downloads ?? 0),
    updatedAt: new Date(now).toISOString(),
  };
}

async function getUserSavings(db, userId, monthKey = currentMonthKey()) {
  const [monthRow, totalRow] = await Promise.all([
    db
      .prepare(
        "SELECT COALESCE(tokens_saved, 0) AS tokens, COALESCE(usd_saved, 0) AS usd, COALESCE(trims_count, 0) AS trims " +
          "FROM savings_monthly WHERE user_id = ?1 AND month_key = ?2",
      )
      .bind(userId, monthKey)
      .first(),
    db
      .prepare(
        "SELECT COALESCE(SUM(tokens_saved), 0) AS tokens, COALESCE(SUM(usd_saved), 0) AS usd, COALESCE(SUM(trims_count), 0) AS trims " +
          "FROM savings_monthly WHERE user_id = ?1",
      )
      .bind(userId)
      .first(),
  ]);
  return {
    monthKey,
    monthTokens: Number(monthRow?.tokens ?? 0),
    monthUsd: Number(monthRow?.usd ?? 0),
    monthTrims: Number(monthRow?.trims ?? 0),
    totalTokens: Number(totalRow?.tokens ?? 0),
    totalUsd: Number(totalRow?.usd ?? 0),
    totalTrims: Number(totalRow?.trims ?? 0),
  };
}

async function authenticate(request, db) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  if (!token || token.length < 16 || token.length > 256) return null;
  const hash = await sha256Hex(token);
  const user = await db
    .prepare(
      "SELECT id, email, verified_at, language, currency, unsubscribed, unsubscribe_token, created_at, updated_at, " +
        "plan, stripe_customer_id, stripe_subscription_id, pro_status, pro_current_period_end, trim_month, trim_count " +
        "FROM email_users WHERE session_token_hash = ?1 AND verified_at IS NOT NULL",
    )
    .bind(hash)
    .first();
  return user || null;
}

async function sendResendEmail(env, { to, subject, html, text, idempotencyKey }) {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("mailer_unconfigured");
  }
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = String(idempotencyKey).slice(0, 256);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers,
    body: JSON.stringify({ from: MAIL_FROM, to, subject, html, text }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`resend_error_${res.status}`);
  }
  return { id: typeof data?.id === "string" ? data.id : null };
}

function buildOtpEmail({ code, language }) {
  const isZh = language === "zh";
  const subject = isZh ? `${code} 是你的 Token Counter 验证码` : `${code} is your Token Counter verification code`;
  const intro = isZh
    ? "输入下方 6 位验证码以完成邮箱验证、下载插件，并开启每月 Token 与费用节省报告："
    : "Enter this 6-digit code to verify your email, download Token Counter, and enable your monthly savings report:";
  const expiry = isZh
    ? "验证码 10 分钟内有效，仅可使用一次。"
    : "This code expires in 10 minutes and can only be used once.";
  const privacy = isZh
    ? "隐私说明：我们从不收集或存储你的提示词内容，仅记录节省的 token 数量与费用汇总。"
    : "Privacy note: We never collect or store your prompts — only aggregate token & cost savings counts.";
  const ignore = isZh
    ? "如果不是你本人操作，可以安全忽略这封邮件。"
    : "If you didn't request this code, you can safely ignore this email.";

  const text = `${intro}\n\n    ${code}\n\n${expiry}\n${privacy}\n\n${ignore}\n\n— Token Counter · ${SITE_URL}`;
  const html = `<!doctype html><html lang="${isZh ? "zh-CN" : "en"}"><body style="margin:0;padding:24px;background:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:480px;background:#fff;border-radius:14px;border:1px solid #e6e8ec;padding:28px" cellpadding="0" cellspacing="0">
<tr><td style="font-size:18px;font-weight:700;letter-spacing:-0.01em;padding-bottom:14px">Token Counter</td></tr>
<tr><td style="font-size:15px;line-height:1.55;color:#222;padding-bottom:16px">${escHtml(intro)}</td></tr>
<tr><td align="center" style="padding:8px 0 20px"><div style="display:inline-block;font-family:SFMono-Regular,Menlo,Consolas,monospace;font-size:36px;font-weight:700;letter-spacing:10px;padding:14px 22px 14px 32px;border-radius:12px;background:#f0f2f5;color:#111">${escHtml(code)}</div></td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#333;padding-bottom:10px">${escHtml(expiry)}</td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#555;padding-bottom:10px">${escHtml(privacy)}</td></tr>
<tr><td style="font-size:12px;line-height:1.5;color:#777;padding-top:8px;border-top:1px solid #eef0f3">${escHtml(ignore)}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html, text };
}

function buildMonthlyReportEmail({ user, savings, monthKey, isPreview = false }) {
  const isZh = normalizeLanguage(user.language) === "zh";
  const currency = normalizeCurrency(user.currency);
  const monthTokensStr = formatInt(savings.monthTokens);
  const monthMoneyStr = formatMoney(savings.monthUsd, currency);
  const totalTokensStr = formatInt(savings.totalTokens);
  const totalMoneyStr = formatMoney(savings.totalUsd, currency);
  const totalTrimsStr = formatInt(savings.totalTrims);
  const monthTrimsStr = formatInt(savings.monthTrims);
  const unsubUrl = `${SITE_URL}/api/unsubscribe?token=${encodeURIComponent(user.unsubscribe_token)}`;

  const badgeText = isPreview
    ? isZh ? `${monthKey} 省钱报告预览` : `${monthKey} Savings Report Preview`
    : isZh ? `${monthKey} 月度省钱报告` : `${monthKey} Monthly Savings Report`;

  const subject = isPreview
    ? isZh
      ? `[预览] Token Counter ${monthKey}：已为你节省 ${totalTokensStr} tokens (${totalMoneyStr})`
      : `[Preview] Token Counter ${monthKey}: You've saved ${totalTokensStr} tokens (${totalMoneyStr})`
    : isZh
      ? `Token Counter ${monthKey} 账单：本月省下 ${monthTokensStr} tokens (${monthMoneyStr})`
      : `Token Counter ${monthKey}: You saved ${monthTokensStr} tokens (${monthMoneyStr})`;

  const heading = isZh ? "你的 AI Token 节省汇总" : "Your AI Token & Cost Savings";
  const sub = isZh
    ? `以下是你使用 Token Counter 精简提示词后的节省统计（货币：${currency}）。`
    : `Here's how much you've saved by trimming prompts with Token Counter (currency: ${currency}).`;

  const monthLabel = isPreview
    ? isZh ? `本月至今 (${monthKey})` : `This month so far (${monthKey})`
    : isZh ? `上月节省 (${monthKey})` : `Last month (${monthKey})`;
  const totalLabel = isZh ? "累计总节省" : "All-time total saved";
  const trimsLabel = isZh ? "累计一键精简次数" : "Total prompts trimmed";
  const ctaLabel = isZh ? "打开 Token Counter 官网" : "Open Token Counter";
  const privacyLine = isZh
    ? "我们只汇总你精简提示词省下的数字，从不上传或保存任何提示词原文。"
    : "We only aggregate your saved counts — your prompt text is never uploaded or stored.";
  const unsubLabel = isZh ? "退订每月省钱报告邮件" : "Unsubscribe from monthly savings emails";

  const text = [
    `Token Counter — ${badgeText}`,
    "",
    `${monthLabel}: ${monthTokensStr} tokens · ${monthMoneyStr} (${monthTrimsStr} trims)`,
    `${totalLabel}: ${totalTokensStr} tokens · ${totalMoneyStr} (${totalTrimsStr} trims)`,
    "",
    `${ctaLabel}: ${SITE_URL}`,
    privacyLine,
    `${unsubLabel}: ${unsubUrl}`,
  ].join("\n");

  const html = `<!doctype html><html lang="${isZh ? "zh-CN" : "en"}"><body style="margin:0;padding:24px;background:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:14px;border:1px solid #e6e8ec;padding:28px" cellpadding="0" cellspacing="0">
<tr><td style="padding-bottom:14px">
  <span style="display:inline-block;font-size:12px;font-weight:600;color:#4f46e5;background:#eef2ff;padding:4px 10px;border-radius:999px">${escHtml(badgeText)}</span>
</td></tr>
<tr><td style="font-size:22px;font-weight:700;letter-spacing:-0.02em;padding-bottom:8px">${escHtml(heading)}</td></tr>
<tr><td style="font-size:14px;line-height:1.55;color:#555;padding-bottom:20px">${escHtml(sub)}</td></tr>
<tr><td style="padding-bottom:12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f9fb;border:1px solid #e8eaef;border-radius:12px">
    <tr><td style="padding:16px 18px">
      <div style="font-size:12px;font-weight:600;color:#666;text-transform:uppercase;letter-spacing:0.03em;padding-bottom:6px">${escHtml(monthLabel)}</div>
      <div style="font-size:28px;font-weight:700;color:#111;letter-spacing:-0.02em">${escHtml(monthTokensStr)} <span style="font-size:15px;font-weight:500;color:#555">tokens</span></div>
      <div style="font-size:16px;font-weight:600;color:#0f766e;padding-top:4px">${escHtml(monthMoneyStr)} ${isZh ? "已省" : "saved"}</div>
    </td></tr>
  </table>
</td></tr>
<tr><td style="padding-bottom:12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f9fb;border:1px solid #e8eaef;border-radius:12px">
    <tr><td style="padding:16px 18px">
      <div style="font-size:12px;font-weight:600;color:#666;text-transform:uppercase;letter-spacing:0.03em;padding-bottom:6px">${escHtml(totalLabel)}</div>
      <div style="font-size:24px;font-weight:700;color:#111;letter-spacing:-0.02em">${escHtml(totalTokensStr)} <span style="font-size:14px;font-weight:500;color:#555">tokens</span> · <span style="color:#0f766e">${escHtml(totalMoneyStr)}</span></div>
      <div style="font-size:13px;color:#555;padding-top:4px">${escHtml(trimsLabel)}: <strong>${escHtml(totalTrimsStr)}</strong></div>
    </td></tr>
  </table>
</td></tr>
<tr><td style="padding:12px 0 20px">
  <a href="${SITE_URL}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:11px 18px;border-radius:10px">${escHtml(ctaLabel)}</a>
</td></tr>
<tr><td style="font-size:12px;line-height:1.55;color:#777;padding-top:14px;border-top:1px solid #eef0f3">
  ${escHtml(privacyLine)}<br/>
  <a href="${unsubUrl}" style="color:#666;text-decoration:underline">${escHtml(unsubLabel)}</a>
</td></tr>
</table></td></tr></table></body></html>`;

  return { subject, html, text };
}

async function handleRequestCode(request, env) {
  const body = await readJsonBody(request);
  const email = normalizeEmail(body.email);
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return json(request, { error: "invalid_email" }, 400);
  }
  const language = normalizeLanguage(body.language);
  const db = env.DB;
  const now = Date.now();

  const recent = await db
    .prepare("SELECT created_at FROM email_otps WHERE email = ?1 ORDER BY created_at DESC LIMIT 1")
    .bind(email)
    .first();
  if (recent && now - Number(recent.created_at) < OTP_COOLDOWN_MS) {
    const retryAfterSec = Math.max(1, Math.ceil((OTP_COOLDOWN_MS - (now - Number(recent.created_at))) / 1000));
    return json(request, { error: "rate_limited", retryAfterSec }, 429);
  }

  const hourly = await db
    .prepare("SELECT COUNT(*) AS n FROM email_otps WHERE email = ?1 AND created_at > ?2")
    .bind(email, now - 3600 * 1000)
    .first();
  if (Number(hourly?.n ?? 0) >= OTP_HOURLY_MAX) {
    return json(request, { error: "rate_limited", retryAfterSec: 3600 }, 429);
  }

  const code = generateLoginCode();
  const salt = randomHex(8);
  const codeHash = `${salt}.${await sha256Hex(`${salt}:${email}:${code}`)}`;
  const otpId = crypto.randomUUID();

  // Retire older unused codes so only the newest code works.
  await db.prepare("UPDATE email_otps SET used = 1 WHERE email = ?1 AND used = 0").bind(email).run();
  await db
    .prepare(
      "INSERT INTO email_otps (id, email, code_hash, expires_at, attempts, used, created_at) VALUES (?1, ?2, ?3, ?4, 0, 0, ?5)",
    )
    .bind(otpId, email, codeHash, now + OTP_TTL_MS, now)
    .run();

  const msg = buildOtpEmail({ code, language });
  try {
    await sendResendEmail(env, { to: email, ...msg });
  } catch {
    return json(request, { error: "email_send_failed" }, 502);
  }

  return json(request, { ok: true, expiresInSec: Math.round(OTP_TTL_MS / 1000) });
}

async function handleVerifyCode(request, env) {
  const body = await readJsonBody(request);
  const email = normalizeEmail(body.email);
  const code = cleanCode(body.code);
  if (!email || !EMAIL_RE.test(email)) return json(request, { error: "invalid_email" }, 400);
  if (!CODE_RE.test(code)) return json(request, { error: "invalid_code" }, 400);

  const db = env.DB;
  const now = Date.now();
  const otp = await db
    .prepare(
      "SELECT id, code_hash, expires_at, attempts FROM email_otps " +
        "WHERE email = ?1 AND used = 0 ORDER BY created_at DESC LIMIT 1",
    )
    .bind(email)
    .first();

  if (!otp || Number(otp.expires_at) < now) {
    return json(request, { error: "code_expired" }, 400);
  }
  if (Number(otp.attempts) >= OTP_MAX_ATTEMPTS) {
    await db.prepare("UPDATE email_otps SET used = 1 WHERE id = ?1").bind(otp.id).run();
    return json(request, { error: "too_many_attempts" }, 429);
  }

  const stored = String(otp.code_hash || "");
  const dot = stored.indexOf(".");
  if (dot <= 0) return json(request, { error: "invalid_code" }, 400);
  const salt = stored.slice(0, dot);
  const expected = `${salt}.${await sha256Hex(`${salt}:${email}:${code}`)}`;
  if (!timingSafeEqualStr(stored, expected)) {
    const nextAttempts = Number(otp.attempts) + 1;
    await db
      .prepare("UPDATE email_otps SET attempts = ?1, used = CASE WHEN ?1 >= ?2 THEN 1 ELSE used END WHERE id = ?3")
      .bind(nextAttempts, OTP_MAX_ATTEMPTS, otp.id)
      .run();
    return json(request, { error: nextAttempts >= OTP_MAX_ATTEMPTS ? "too_many_attempts" : "invalid_code" }, nextAttempts >= OTP_MAX_ATTEMPTS ? 429 : 400);
  }

  await db.prepare("UPDATE email_otps SET used = 1 WHERE email = ?1 AND used = 0").bind(email).run();

  const sessionToken = randomHex(32);
  const sessionTokenHash = await sha256Hex(sessionToken);
  const reqLang = body.language === "zh" || body.language === "en" ? body.language : null;
  const reqCurr = typeof body.currency === "string" && Object.prototype.hasOwnProperty.call(FX_RATES, body.currency) ? body.currency : null;

  const existing = await db
    .prepare("SELECT id, language, currency, unsubscribed, plan, stripe_customer_id, stripe_subscription_id, pro_status, pro_current_period_end, trim_month, trim_count FROM email_users WHERE email = ?1")
    .bind(email)
    .first();

  let userId;
  let language;
  let currency;
  let unsubscribed = 0;

  if (existing) {
    userId = existing.id;
    language = reqLang || normalizeLanguage(existing.language);
    currency = reqCurr || normalizeCurrency(existing.currency);
    unsubscribed = Number(existing.unsubscribed) ? 1 : 0;
    await db
      .prepare(
        "UPDATE email_users SET verified_at = COALESCE(verified_at, ?1), session_token_hash = ?2, language = ?3, currency = ?4, updated_at = ?1 WHERE id = ?5",
      )
      .bind(now, sessionTokenHash, language, currency, userId)
      .run();
  } else {
    userId = crypto.randomUUID();
    language = reqLang || "en";
    currency = reqCurr || "USD";
    const unsubToken = randomHex(24);
    await db
      .prepare(
        "INSERT INTO email_users (id, email, verified_at, session_token_hash, language, currency, unsubscribed, unsubscribe_token, created_at, updated_at) " +
          "VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?3, ?3)",
      )
      .bind(userId, email, now, sessionTokenHash, language, currency, unsubToken)
      .run();
  }

  const savings = await getUserSavings(db, userId);
  const sub = buildSubscriptionState(existing || { plan: "free", trim_month: null, trim_count: 0 }, env, now);
  return json(request, {
    ok: true,
    sessionToken,
    email,
    language,
    currency,
    unsubscribed: Boolean(unsubscribed),
    savings,
    ...sub,
  });
}

async function handleMe(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);
  const savings = await getUserSavings(env.DB, user.id);
  const sub = buildSubscriptionState(user, env, Date.now());
  return json(request, {
    ok: true,
    email: user.email,
    language: normalizeLanguage(user.language),
    currency: normalizeCurrency(user.currency),
    unsubscribed: Boolean(user.unsubscribed),
    savings,
    ...sub,
  });
}

async function handleRecordSavings(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);

  const body = await readJsonBody(request);
  const tokensSaved = Math.round(Number(body.tokensSaved));
  const usdSaved = Number(body.usdSaved);
  const trimsCount = body.trimsCount == null ? 1 : Math.round(Number(body.trimsCount));

  if (
    !Number.isFinite(tokensSaved) || tokensSaved < 0 || tokensSaved > 5_000_000 ||
    !Number.isFinite(usdSaved) || usdSaved < 0 || usdSaved > 1_000 ||
    !Number.isFinite(trimsCount) || trimsCount < 0 || trimsCount > 1_000
  ) {
    return json(request, { error: "invalid_savings_payload" }, 400);
  }

  const now = Date.now();
  const monthKey = currentMonthKey(new Date(now));
  const db = env.DB;

  if (tokensSaved > 0 || usdSaved > 0 || trimsCount > 0) {
    await db
      .prepare(
        "INSERT INTO savings_monthly (user_id, month_key, tokens_saved, usd_saved, trims_count, updated_at) " +
          "VALUES (?1, ?2, ?3, ?4, ?5, ?6) " +
          "ON CONFLICT(user_id, month_key) DO UPDATE SET " +
          "tokens_saved = tokens_saved + excluded.tokens_saved, " +
          "usd_saved = usd_saved + excluded.usd_saved, " +
          "trims_count = trims_count + excluded.trims_count, " +
          "updated_at = excluded.updated_at",
      )
      .bind(user.id, monthKey, tokensSaved, usdSaved, trimsCount, now)
      .run();
  }

  const nextLang = body.language === "zh" || body.language === "en" ? body.language : null;
  const nextCurr = typeof body.currency === "string" && Object.prototype.hasOwnProperty.call(FX_RATES, body.currency) ? body.currency : null;
  if (nextLang || nextCurr) {
    await db
      .prepare("UPDATE email_users SET language = ?1, currency = ?2, updated_at = ?3 WHERE id = ?4")
      .bind(nextLang || normalizeLanguage(user.language), nextCurr || normalizeCurrency(user.currency), now, user.id)
      .run();
  }

  const savings = await getUserSavings(db, user.id, monthKey);
  return json(request, { ok: true, savings });
}

async function handleSendPreview(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);

  const db = env.DB;
  const now = Date.now();
  const lastPreview = await db
    .prepare("SELECT sent_at FROM monthly_email_logs WHERE user_id = ?1 AND month_key = 'preview'")
    .bind(user.id)
    .first();
  if (lastPreview && now - Number(lastPreview.sent_at) < PREVIEW_COOLDOWN_MS) {
    const retryAfterSec = Math.max(1, Math.ceil((PREVIEW_COOLDOWN_MS - (now - Number(lastPreview.sent_at))) / 1000));
    return json(request, { error: "rate_limited", retryAfterSec }, 429);
  }

  const monthKey = currentMonthKey(new Date(now));
  const savings = await getUserSavings(db, user.id, monthKey);
  const msg = buildMonthlyReportEmail({ user, savings, monthKey, isPreview: true });

  let sent;
  try {
    sent = await sendResendEmail(env, { to: user.email, ...msg });
  } catch {
    return json(request, { error: "email_send_failed" }, 502);
  }

  await db
    .prepare(
      "INSERT INTO monthly_email_logs (user_id, month_key, sent_at, resend_email_id) VALUES (?1, 'preview', ?2, ?3) " +
        "ON CONFLICT(user_id, month_key) DO UPDATE SET sent_at = excluded.sent_at, resend_email_id = excluded.resend_email_id",
    )
    .bind(user.id, now, sent.id)
    .run();

  return json(request, { ok: true, emailId: sent.id, monthKey, savings });
}

async function handleUnsubscribe(url, env) {
  const token = (url.searchParams.get("token") || "").trim();
  if (!token) {
    return htmlResponse("<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>Invalid link</h2></body></html>", 400);
  }
  const now = Date.now();
  const user = await env.DB.prepare("SELECT id, language FROM email_users WHERE unsubscribe_token = ?1").bind(token).first();
  if (user) {
    await env.DB.prepare("UPDATE email_users SET unsubscribed = 1, updated_at = ?1 WHERE id = ?2").bind(now, user.id).run();
  }
  const isZh = user?.language === "zh";
  const title = isZh ? "已退订月度报告" : "Unsubscribed";
  const msg = isZh
    ? "你已成功退订 Token Counter 每月省钱报告邮件。"
    : "You've been unsubscribed from Token Counter monthly savings emails.";
  const back = isZh ? "返回 Token Counter 官网" : "Back to Token Counter";
  return htmlResponse(`<!doctype html><html lang="${isZh ? "zh-CN" : "en"}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escHtml(title)} · Token Counter</title></head>
<body style="margin:0;padding:48px 20px;background:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111">
<div style="max-width:460px;margin:0 auto;background:#fff;border:1px solid #e6e8ec;border-radius:14px;padding:32px;text-align:center">
  <h1 style="margin:0 0 10px;font-size:20px">${escHtml(title)}</h1>
  <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#555">${escHtml(msg)}</p>
  <a href="${SITE_URL}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:10px">${escHtml(back)}</a>
</div></body></html>`);
}

async function runMonthlyReports(env, scheduledTime) {
  const db = env.DB;
  const now = scheduledTime || Date.now();
  const monthKey = previousMonthKey(new Date(now));

  const { results: users } = await db
    .prepare(
      "SELECT u.id, u.email, u.language, u.currency, u.unsubscribe_token " +
        "FROM email_users u " +
        "WHERE u.verified_at IS NOT NULL AND COALESCE(u.unsubscribed, 0) = 0 " +
        "AND NOT EXISTS (SELECT 1 FROM monthly_email_logs l WHERE l.user_id = u.id AND l.month_key = ?1) " +
        "LIMIT 500",
    )
    .bind(monthKey)
    .all();

  if (!users || users.length === 0) return;

  for (const user of users) {
    try {
      const savings = await getUserSavings(db, user.id, monthKey);
      const msg = buildMonthlyReportEmail({ user, savings, monthKey, isPreview: false });
      const sent = await sendResendEmail(env, {
        to: user.email,
        ...msg,
        idempotencyKey: `tc-monthly-${user.id}-${monthKey}`,
      });
      await db
        .prepare(
          "INSERT OR IGNORE INTO monthly_email_logs (user_id, month_key, sent_at, resend_email_id) VALUES (?1, ?2, ?3, ?4)",
        )
        .bind(user.id, monthKey, Date.now(), sent.id)
        .run();
    } catch (err) {
      console.error("monthly_report_failed", user.id, String(err));
    }
  }
}

async function handleFeedback(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);
  const body = await readJsonBody(request);
  const category = typeof body.category === "string" ? body.category.trim().toLowerCase() : "";
  if (!FEEDBACK_CATEGORIES.has(category)) return json(request, { error: "invalid_category" }, 400);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 3 || message.length > 2000) return json(request, { error: "invalid_message" }, 400);
  const source = body.source === "extension" ? "extension" : "web";
  const now = Date.now();
  const last = await env.DB.prepare(
    "SELECT MAX(created_at) AS last_at, SUM(CASE WHEN created_at > ?2 THEN 1 ELSE 0 END) AS hour_count FROM feedback WHERE user_id = ?1",
  ).bind(user.id, now - 60 * 60 * 1000).first();
  if (last?.last_at && now - Number(last.last_at) < FEEDBACK_COOLDOWN_MS) return json(request, { error: "rate_limited" }, 429);
  if (Number(last?.hour_count ?? 0) >= FEEDBACK_HOURLY_MAX) return json(request, { error: "rate_limited" }, 429);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO feedback (id, user_id, email, category, message, source, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
  ).bind(id, user.id, user.email, category, message, source, now).run();
  return json(request, { ok: true, id });
}


function buildSubscriptionState(user, env, now = Date.now()) {
  const monthKey = currentMonthKey(new Date(now));
  const rawPlan = user?.plan === "pro" ? "pro" : "free";
  const proStatus = user?.pro_status || null;
  const periodEndMs = user?.pro_current_period_end ? Number(user.pro_current_period_end) : null;
  const isPro = rawPlan === "pro";
  const trimsUsed = user?.trim_month === monthKey ? Math.max(0, Number(user?.trim_count || 0)) : 0;
  const trimLimit = isPro ? null : FREE_MONTHLY_TRIM_LIMIT;
  const trimsRemaining = isPro ? null : Math.max(0, FREE_MONTHLY_TRIM_LIMIT - trimsUsed);
  return {
    plan: isPro ? "pro" : "free",
    isPro,
    proStatus,
    proCurrentPeriodEnd: periodEndMs && Number.isFinite(periodEndMs) ? new Date(periodEndMs).toISOString() : null,
    trimLimit,
    trimsUsed,
    trimsRemaining,
    trimMonth: monthKey,
    canManageBilling: Boolean(user?.stripe_customer_id && env?.STRIPE_SECRET_KEY),
    billingReady: true,
  };
}

async function handleBillingPlans(request, env) {
  return json(request, {
    ok: true,
    productId: STRIPE_PRODUCT_ID,
    freeMonthlyTrimLimit: FREE_MONTHLY_TRIM_LIMIT,
    currency: "USD",
    plans: {
      month: {
        priceId: STRIPE_PRICE_MONTHLY,
        amountCents: 299,
        amountUsd: 2.99,
        interval: "month",
        paymentLink: STRIPE_PAYMENT_LINK_MONTHLY,
      },
      year: {
        priceId: STRIPE_PRICE_YEARLY,
        amountCents: 1900,
        amountUsd: 19.0,
        interval: "year",
        paymentLink: STRIPE_PAYMENT_LINK_YEARLY,
      },
    },
    checkoutSessionEnabled: Boolean(env?.STRIPE_SECRET_KEY),
    webhookConfigured: Boolean(env?.STRIPE_WEBHOOK_SECRET),
  });
}

async function handleConsumeTrim(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);

  const now = Date.now();
  const monthKey = currentMonthKey(new Date(now));
  const db = env.DB;
  const isPro = user.plan === "pro";

  if (isPro) {
    await db
      .prepare(
        "UPDATE email_users SET trim_count = CASE WHEN trim_month = ?1 THEN trim_count + 1 ELSE 1 END, trim_month = ?1, updated_at = ?2 WHERE id = ?3",
      )
      .bind(monthKey, now, user.id)
      .run();
    const nextCount = user.trim_month === monthKey ? Number(user.trim_count || 0) + 1 : 1;
    const sub = buildSubscriptionState({ ...user, trim_month: monthKey, trim_count: nextCount }, env, now);
    return json(request, { ok: true, allowed: true, ...sub });
  }

  const res = await db
    .prepare(
      "UPDATE email_users " +
        "SET trim_count = CASE WHEN trim_month = ?1 THEN trim_count + 1 ELSE 1 END, trim_month = ?1, updated_at = ?2 " +
        "WHERE id = ?3 AND (trim_month IS NULL OR trim_month != ?1 OR trim_count < ?4)",
    )
    .bind(monthKey, now, user.id, FREE_MONTHLY_TRIM_LIMIT)
    .run();

  if (!res?.meta?.changes) {
    return json(
      request,
      {
        ok: false,
        allowed: false,
        error: "trim_limit_reached",
        limit: FREE_MONTHLY_TRIM_LIMIT,
        used: FREE_MONTHLY_TRIM_LIMIT,
        remaining: 0,
        trimLimit: FREE_MONTHLY_TRIM_LIMIT,
        trimsUsed: FREE_MONTHLY_TRIM_LIMIT,
        trimsRemaining: 0,
        trimMonth: monthKey,
        upgradeUrl: `${SITE_URL}/#pricing`,
      },
      402,
    );
  }

  const updatedRow = await db
    .prepare("SELECT trim_month, trim_count FROM email_users WHERE id = ?1")
    .bind(user.id)
    .first();
  const sub = buildSubscriptionState(
    { ...user, trim_month: updatedRow?.trim_month || monthKey, trim_count: Number(updatedRow?.trim_count || 1) },
    env,
    now,
  );
  return json(request, { ok: true, allowed: true, ...sub });
}

async function stripeFormPost(secretKey, endpoint, params) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") body.set(k, String(v));
  }
  const res = await fetch(`https://api.stripe.com/v1${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `stripe_http_${res.status}`;
    throw new Error(msg);
  }
  return data;
}

async function handleBillingCheckout(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);

  const body = await readJsonBody(request);
  const interval = body.interval === "year" ? "year" : "month";
  const priceId = interval === "year" ? STRIPE_PRICE_YEARLY : STRIPE_PRICE_MONTHLY;
  const fallbackLink = interval === "year" ? STRIPE_PAYMENT_LINK_YEARLY : STRIPE_PAYMENT_LINK_MONTHLY;

  if (env.STRIPE_SECRET_KEY) {
    try {
      const params = {
        mode: "subscription",
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
        client_reference_id: user.email,
        allow_promotion_codes: "true",
        success_url: `${SITE_URL}/?checkout=success#pricing`,
        cancel_url: `${SITE_URL}/?checkout=canceled#pricing`,
        "metadata[email]": user.email,
        "metadata[user_id]": user.id,
        "metadata[product]": "token-counter-pro",
        "metadata[interval]": interval,
        "subscription_data[metadata][email]": user.email,
        "subscription_data[metadata][user_id]": user.id,
        "subscription_data[metadata][product]": "token-counter-pro",
      };
      if (user.stripe_customer_id) {
        params.customer = user.stripe_customer_id;
      } else {
        params.customer_email = user.email;
      }
      const session = await stripeFormPost(env.STRIPE_SECRET_KEY, "/checkout/sessions", params);
      if (session?.url) {
        return json(request, { ok: true, mode: "checkout_session", interval, url: session.url });
      }
    } catch {
      // Fall through cleanly to live Stripe Payment Link so checkout never breaks
    }
  }

  const url = `${fallbackLink}?prefilled_email=${encodeURIComponent(user.email)}&client_reference_id=${encodeURIComponent(user.email)}`;
  return json(request, { ok: true, mode: "payment_link", interval, url });
}

async function handleBillingPortal(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);
  if (!env.STRIPE_SECRET_KEY || !user.stripe_customer_id) {
    return json(
      request,
      {
        error: "portal_unavailable",
        message: "Billing portal is not available for this session yet. Please contact chuzoly.partners@gmail.com to manage or cancel your subscription.",
      },
      400,
    );
  }
  try {
    const portal = await stripeFormPost(env.STRIPE_SECRET_KEY, "/billing_portal/sessions", {
      customer: user.stripe_customer_id,
      return_url: `${SITE_URL}/#pricing`,
    });
    return json(request, { ok: true, url: portal.url });
  } catch {
    return json(request, { error: "portal_failed" }, 502);
  }
}

async function verifyStripeSignature(payload, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const parts = sigHeader.split(",").map((p) => p.trim());
  let timestamp = null;
  const signatures = [];
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx);
    const v = part.slice(idx + 1);
    if (k === "t") timestamp = Number(v);
    if (k === "v1") signatures.push(v);
  }
  if (!timestamp || !Number.isFinite(timestamp) || signatures.length === 0) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestamp) > STRIPE_WEBHOOK_TOLERANCE_SEC) return false;

  const signedPayload = `${timestamp}.${payload}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedPayload));
  const expected = Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
  return signatures.some((sig) => timingSafeEqualStr(sig, expected));
}

async function upsertProStatusByMatch(db, { email, customerId, subscriptionId, plan, proStatus, periodEndMs }) {
  const now = Date.now();
  const normEmail = normalizeEmail(email);
  let target = null;

  if (subscriptionId) {
    target = await db.prepare("SELECT id FROM email_users WHERE stripe_subscription_id = ?1").bind(subscriptionId).first();
  }
  if (!target && customerId) {
    target = await db.prepare("SELECT id FROM email_users WHERE stripe_customer_id = ?1").bind(customerId).first();
  }
  if (!target && normEmail && EMAIL_RE.test(normEmail)) {
    target = await db.prepare("SELECT id FROM email_users WHERE email = ?1").bind(normEmail).first();
  }

  if (target) {
    await db
      .prepare(
        "UPDATE email_users SET " +
          "plan = ?1, " +
          "stripe_customer_id = COALESCE(?2, stripe_customer_id), " +
          "stripe_subscription_id = COALESCE(?3, stripe_subscription_id), " +
          "pro_status = COALESCE(?4, pro_status), " +
          "pro_current_period_end = COALESCE(?5, pro_current_period_end), " +
          "updated_at = ?6 " +
          "WHERE id = ?7",
      )
      .bind(plan, customerId || null, subscriptionId || null, proStatus || null, periodEndMs ?? null, now, target.id)
      .run();
    return true;
  }

  if (normEmail && EMAIL_RE.test(normEmail)) {
    const userId = crypto.randomUUID();
    const unsubToken = randomHex(24);
    await db
      .prepare(
        "INSERT INTO email_users (id, email, verified_at, session_token_hash, language, currency, unsubscribed, unsubscribe_token, created_at, updated_at, plan, stripe_customer_id, stripe_subscription_id, pro_status, pro_current_period_end, trim_month, trim_count) " +
          "VALUES (?1, ?2, NULL, NULL, 'en', 'USD', 0, ?3, ?4, ?4, ?5, ?6, ?7, ?8, ?9, NULL, 0)",
      )
      .bind(userId, normEmail, unsubToken, now, plan, customerId || null, subscriptionId || null, proStatus || null, periodEndMs ?? null)
      .run();
    return true;
  }

  return false;
}

async function handleBillingWebhook(request, env) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return json(request, { error: "webhook_not_configured" }, 503);
  }
  const rawBody = await request.text();
  const sigHeader = request.headers.get("Stripe-Signature") || "";
  const valid = await verifyStripeSignature(rawBody, sigHeader, env.STRIPE_WEBHOOK_SECRET);
  if (!valid) {
    return json(request, { error: "invalid_signature" }, 400);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json(request, { error: "invalid_json" }, 400);
  }

  const type = event?.type;
  const obj = event?.data?.object || {};
  const db = env.DB;

  if (type === "checkout.session.completed") {
    const email = obj?.metadata?.email || obj?.client_reference_id || obj?.customer_details?.email || obj?.customer_email || "";
    const customerId = typeof obj?.customer === "string" ? obj.customer : null;
    const subscriptionId = typeof obj?.subscription === "string" ? obj.subscription : null;
    if (obj?.mode === "subscription" || subscriptionId) {
      await upsertProStatusByMatch(db, {
        email,
        customerId,
        subscriptionId,
        plan: "pro",
        proStatus: "active",
        periodEndMs: null,
      });
    }
  } else if (type === "customer.subscription.created" || type === "customer.subscription.updated") {
    const status = String(obj?.status || "");
    const isActive = status === "active" || status === "trialing";
    const customerId = typeof obj?.customer === "string" ? obj.customer : null;
    const subscriptionId = typeof obj?.id === "string" ? obj.id : null;
    const email = obj?.metadata?.email || "";
    const periodEndMs = obj?.current_period_end ? Number(obj.current_period_end) * 1000 : null;
    await upsertProStatusByMatch(db, {
      email,
      customerId,
      subscriptionId,
      plan: isActive ? "pro" : "free",
      proStatus: status || null,
      periodEndMs,
    });
  } else if (type === "customer.subscription.deleted") {
    const customerId = typeof obj?.customer === "string" ? obj.customer : null;
    const subscriptionId = typeof obj?.id === "string" ? obj.id : null;
    const email = obj?.metadata?.email || "";
    const periodEndMs = obj?.current_period_end ? Number(obj.current_period_end) * 1000 : null;
    await upsertProStatusByMatch(db, {
      email,
      customerId,
      subscriptionId,
      plan: "free",
      proStatus: "canceled",
      periodEndMs,
    });
  } else if (type === "invoice.payment_succeeded") {
    const customerId = typeof obj?.customer === "string" ? obj.customer : null;
    const subscriptionId = typeof obj?.subscription === "string" ? obj.subscription : null;
    const email = obj?.customer_email || "";
    const linePeriodEnd = obj?.lines?.data?.[0]?.period?.end;
    const periodEndMs = linePeriodEnd ? Number(linePeriodEnd) * 1000 : null;
    if (subscriptionId) {
      await upsertProStatusByMatch(db, {
        email,
        customerId,
        subscriptionId,
        plan: "pro",
        proStatus: "active",
        periodEndMs,
      });
    }
  }

  return json(request, { received: true });
}


function handlePricing(request) {
  const models = [...pricingCatalog.models].sort((a, b) => a.sort - b.sort);
  const body = {
    ok: true,
    version: pricingCatalog.verifiedOn,
    updatedAt: pricingCatalog.verifiedOn,
    sources: pricingCatalog.sources,
    models,
  };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(request),
    },
  });
}

function normalizeAiTrimMode(mode) {
  if (mode === "english" || mode === "structured" || mode === "compact") return mode;
  return "compact";
}

function buildAiTrimSystemPrompt(mode, language) {
  const cleanMode = normalizeAiTrimMode(mode);
  const preserve =
    "Preserve 100% of the exact intent, requirements, constraints, numbers, URLs, variable names, and code blocks verbatim.";
  const outputRule =
    "Return ONLY the rewritten prompt text with no preamble, no surrounding quotes, and no explanation.";

  if (cleanMode === "english") {
    return [
      "You are an expert prompt optimizer and translator.",
      "Translate non-English prompts (such as Chinese, Japanese, or Korean) into a concise, high-precision English prompt to save 35-50% tokens.",
      "If the prompt is already in English, compress it concisely in English.",
      preserve,
      "Keep code blocks, quoted identifiers, and exact target-output language requests intact.",
      outputRule,
    ].join(" ");
  }

  const langHint =
    language === "zh"
      ? "The prompt is in Simplified Chinese; keep the output in Simplified Chinese."
      : language === "en"
        ? "The prompt is in English; keep the output in English."
        : "Keep the exact same language as the input prompt.";

  if (cleanMode === "structured") {
    return [
      "You are an expert prompt architect.",
      "Rewrite the user's prompt into clean, token-efficient structured Markdown bullet points (Goal, Constraints, Input/Output) for clearer LLM execution.",
      preserve,
      "Remove polite filler, repetition, and verbosity.",
      langHint,
      outputRule,
    ].join(" ");
  }

  return [
    "You are an expert prompt compressor.",
    "Rewrite the user's prompt to use significantly fewer tokens while preserving exact meaning.",
    preserve,
    "Remove polite filler, repetition, and verbosity without losing meaning.",
    langHint,
    outputRule,
  ].join(" ");
}

async function handleAiTrim(request, env) {
  const user = await authenticate(request, env.DB);
  if (!user) return json(request, { error: "unauthorized" }, 401);

  const body = await readJsonBody(request);
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > AI_TRIM_MAX_CHARS) {
    return json(request, { error: "invalid_prompt" }, 400);
  }

  if (!env.AI || typeof env.AI.run !== "function") {
    return json(request, { error: "ai_unavailable" }, 503);
  }

  const now = Date.now();
  const monthKey = currentMonthKey(new Date(now));
  const sub = buildSubscriptionState(user, env, now);
  const mode = normalizeAiTrimMode(body.mode);
  const language = body.language === "zh" ? "zh" : body.language === "en" ? "en" : undefined;

  let reservedFree = false;
  let usedAfter = sub.trimsUsed;

  if (!sub.isPro) {
    const reserve = await env.DB
      .prepare(
        "UPDATE email_users " +
          "SET trim_count = CASE WHEN trim_month = ?1 THEN trim_count + 1 ELSE 1 END, trim_month = ?1, updated_at = ?2 " +
          "WHERE id = ?3 AND (trim_month IS NULL OR trim_month != ?1 OR trim_count < ?4)",
      )
      .bind(monthKey, now, user.id, FREE_MONTHLY_TRIM_LIMIT)
      .run();

    if (!reserve?.meta?.changes) {
      return json(
        request,
        {
          error: "quota_exceeded",
          used: FREE_MONTHLY_TRIM_LIMIT,
          limit: FREE_MONTHLY_TRIM_LIMIT,
          remaining: 0,
          plan: "free",
          trimMonth: monthKey,
          upgradeUrl: `${SITE_URL}/#pricing`,
        },
        402,
      );
    }
    reservedFree = true;
    usedAfter = user.trim_month === monthKey ? Number(user.trim_count || 0) + 1 : 1;
  }

  const systemPrompt = buildAiTrimSystemPrompt(mode, language);
  const maxTokens = Math.min(4096, Math.max(256, Math.ceil(prompt.length * 0.85)));

  for (const model of AI_TRIM_MODELS) {
    try {
      const userMessage =
        mode === "english"
          ? `Translate and compress the following prompt into concise English. Do NOT answer or respond to the prompt—only output the rewritten English prompt:\n\n<prompt>\n${prompt}\n</prompt>`
          : mode === "structured"
            ? `Rewrite the following prompt as concise structured Markdown bullet points. Do NOT answer the prompt—only output the rewritten prompt:\n\n<prompt>\n${prompt}\n</prompt>`
            : `Compress the following prompt to use fewer tokens while preserving all requirements. Do NOT answer the prompt—only output the compressed prompt:\n\n<prompt>\n${prompt}\n</prompt>`;
      const result = await env.AI.run(model, {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.1,
        max_tokens: maxTokens,
      });
      const rawText =
        typeof result?.response === "string"
          ? result.response
          : typeof result?.choices?.[0]?.message?.content === "string"
            ? result.choices[0].message.content
            : "";
      const trimmed = rawText.trim();
      if (trimmed) {
        if (sub.isPro) {
          await env.DB
            .prepare(
              "UPDATE email_users SET trim_count = CASE WHEN trim_month = ?1 THEN trim_count + 1 ELSE 1 END, trim_month = ?1, updated_at = ?2 WHERE id = ?3",
            )
            .bind(monthKey, now, user.id)
            .run();
          usedAfter = user.trim_month === monthKey ? Number(user.trim_count || 0) + 1 : 1;
          return json(request, {
            ok: true,
            trimmed,
            model,
            mode,
            used: usedAfter,
            limit: null,
            remaining: null,
            plan: "pro",
            trimMonth: monthKey,
          });
        }
        return json(request, {
          ok: true,
          trimmed,
          model,
          mode,
          used: usedAfter,
          limit: FREE_MONTHLY_TRIM_LIMIT,
          remaining: Math.max(0, FREE_MONTHLY_TRIM_LIMIT - usedAfter),
          plan: "free",
          trimMonth: monthKey,
        });
      }
    } catch {
      // try next model
    }
  }

  if (reservedFree) {
    await env.DB
      .prepare("UPDATE email_users SET trim_count = CASE WHEN trim_count > 0 THEN trim_count - 1 ELSE 0 END WHERE id = ?1 AND trim_month = ?2")
      .bind(user.id, monthKey)
      .run()
      .catch(() => {});
  }
  return json(request, { error: "ai_trim_failed" }, 502);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const db = env.DB;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { "Cache-Control": "no-store", ...corsHeaders(request) } });
    }

    try {
      if (path === "/api/track" || path.startsWith("/api/admin/")) {
        const adminRes = await routeAdmin(request, env, path, json);
        if (adminRes) return adminRes;
      }

      if (path === "/api/stats" && (request.method === "GET" || request.method === "HEAD")) {
        return json(request, await readStats(db));
      }

      if (path === "/api/visit" && request.method === "POST") {
        let clientId = null;
        const body = await readJsonBody(request);
        if (typeof body.clientId === "string") clientId = body.clientId.trim().toLowerCase();
        if (!clientId || !UUID_RE.test(clientId)) clientId = crypto.randomUUID();
        const now = Date.now();
        await db
          .prepare(
            "INSERT INTO visitors (client_id, first_seen, last_seen) VALUES (?1, ?2, ?2) " +
              "ON CONFLICT(client_id) DO UPDATE SET last_seen = ?2",
          )
          .bind(clientId, now)
          .run();
        return json(request, { ...(await readStats(db)), clientId });
      }

      if (path === "/api/download" && request.method === "HEAD") {
        return new Response(null, { status: 302, headers: { Location: ZIP_URL, "Cache-Control": "no-store" } });
      }

      if (path === "/api/download" && request.method === "GET") {
        await db
          .prepare(
            "INSERT INTO counters (key, value) VALUES ('downloads', 1) ON CONFLICT(key) DO UPDATE SET value = value + 1",
          )
          .run();
        return new Response(null, {
          status: 302,
          headers: { Location: ZIP_URL, "Cache-Control": "no-store", ...corsHeaders(request) },
        });
      }

      if (path === "/api/auth/request-code" && request.method === "POST") {
        return await handleRequestCode(request, env);
      }

      if (path === "/api/auth/verify-code" && request.method === "POST") {
        return await handleVerifyCode(request, env);
      }

      if (path === "/api/auth/me" && request.method === "GET") {
        return await handleMe(request, env);
      }

      if (path === "/api/savings/record" && request.method === "POST") {
        return await handleRecordSavings(request, env);
      }

      if (path === "/api/reports/send-preview" && request.method === "POST") {
        return await handleSendPreview(request, env);
      }

      if (path === "/api/feedback" && request.method === "POST") {
        return await handleFeedback(request, env);
      }

      if (path === "/api/unsubscribe" && request.method === "GET") {
        return await handleUnsubscribe(url, env);
      }

      if (path === "/api/trim/consume" && request.method === "POST") {
        return await handleConsumeTrim(request, env);
      }

      if (path === "/api/billing/plans" && request.method === "GET") {
        return await handleBillingPlans(request, env);
      }

      if (path === "/api/billing/checkout" && request.method === "POST") {
        return await handleBillingCheckout(request, env);
      }

      if (path === "/api/billing/portal" && request.method === "POST") {
        return await handleBillingPortal(request, env);
      }

      if (path === "/api/pricing" && (request.method === "GET" || request.method === "HEAD")) {
        return handlePricing(request);
      }

      if (path === "/api/ai/trim" && request.method === "POST") {
        return await handleAiTrim(request, env);
      }

      if (path === "/api/billing/webhook" && request.method === "POST") {
        return await handleBillingWebhook(request, env);
      }

      return json(request, { error: "not_found" }, 404);
    } catch {
      return json(request, { error: "server_error" }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runMonthlyReports(env, event.scheduledTime));
  },
};
