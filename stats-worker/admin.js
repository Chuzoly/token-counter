// Token Counter private admin dashboard API.
// Login: email OTP (Resend, same sender as site login) -> admin session, 30 days.
// Only ADMIN_EMAIL may request a code or hold a session. All data endpoints require a valid admin session.

export const ADMIN_EMAIL = "leeyongwei210084@gmail.com";
const ADMIN_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const OTP_HOURLY_MAX = 10;
const OTP_MAX_ATTEMPTS = 5;
const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const MAIL_FROM = "Token Counter <noreply@chuzoly.com>";
const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;
const DETAIL_SINCE = "2027-01-01";

// Lee's own tests on 2026-12-18 (kept as baseline, subtracted from totals).
export const BASELINE = { visitors: 36, downloads: 9, emailUsers: 1, aiTrims: 1 };

const TC_PRODUCT_ID = "prod_VphGJWyBD3JjSn";
const TC_PRICES = {
  price_1UqA2r5x09hsqecuhVx96EmO: "month",
  price_1UqA2t5x09hsqecuFdbianEW: "year",
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BOT_UA_RE = /bot|crawl|spider|slurp|headless|phantom|selenium|puppeteer|playwright|lighthouse|pagespeed|prerender|curl|wget|python-requests|go-http-client|axios|node-fetch|scrapy|facebookexternalhit|preview/i;

export async function ensureAdminSchema(db) {
  const stmts = [
    "CREATE TABLE IF NOT EXISTS admin_otps (id TEXT PRIMARY KEY, email TEXT NOT NULL, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)",
    "CREATE INDEX IF NOT EXISTS idx_admin_otps_email_created ON admin_otps (email, created_at DESC)",
    "CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS analytics_events (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, kind TEXT NOT NULL, path TEXT, referrer TEXT, source TEXT, device TEXT, country TEXT, button TEXT, created_at INTEGER NOT NULL, day_key TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events (created_at)",
    "CREATE INDEX IF NOT EXISTS idx_analytics_events_client ON analytics_events (client_id, created_at)",
    "CREATE INDEX IF NOT EXISTS idx_analytics_events_day ON analytics_events (day_key, kind)",
  ];
  for (const s of stmts) await db.prepare(s).run();
}

function normalizeEmail(raw) {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function cleanCode(raw) {
  return String(raw ?? "")
    .replace(/[\s\u00a0\u3000-]/g, "")
    .replace(/[０-９]/g, (d) => String(d.charCodeAt(0) - 0xff10));
}

function randomHex(byteLen = 32) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateLoginCode() {
  const LIMIT = Math.floor(0x100000000 / 1000000) * 1000000;
  const a = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(a);
    if (a[0] < LIMIT) return String(a[0] % 1000000).padStart(6, "0");
  }
}

async function sha256Hex(input) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(input)));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readBody(request) {
  try {
    const text = await request.text();
    if (!text || text.length > 4000) return {};
    const body = JSON.parse(text);
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

export function mytDayKey(ms) {
  return new Date(ms + MYT_OFFSET_MS).toISOString().slice(0, 10);
}

function dayKeyAdd(dayKey, days) {
  const t = Date.parse(dayKey + "T00:00:00Z") + days * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

function dayKeyStartMs(dayKey) {
  return Date.parse(dayKey + "T00:00:00Z") - MYT_OFFSET_MS;
}

export function isBotUA(ua) {
  if (!ua || typeof ua !== "string" || ua.trim().length < 10) return true;
  return BOT_UA_RE.test(ua);
}

export function parseDevice(ua) {
  const s = String(ua || "");
  let os = "其他设备";
  if (/iPhone|iPod/.test(s)) os = "iPhone";
  else if (/iPad/.test(s)) os = "iPad";
  else if (/Android/.test(s)) os = /Mobile/.test(s) ? "Android 手机" : "Android 平板";
  else if (/Windows/.test(s)) os = "Windows";
  else if (/Macintosh|Mac OS X/.test(s)) os = "Mac";
  else if (/CrOS/.test(s)) os = "Chromebook";
  else if (/Linux/.test(s)) os = "Linux";
  let browser = "浏览器";
  if (/Edg(e|A|iOS)?\//.test(s)) browser = "Edge";
  else if (/OPR\/|Opera/.test(s)) browser = "Opera";
  else if (/SamsungBrowser\//.test(s)) browser = "Samsung";
  else if (/Firefox\/|FxiOS/.test(s)) browser = "Firefox";
  else if (/Chrome\/|CriOS/.test(s)) browser = "Chrome";
  else if (/Safari\//.test(s)) browser = "Safari";
  return os + " · " + browser;
}

const SOURCE_NAMES = {
  "t.co": "X (t.co)",
  "x.com": "X (t.co)",
  "twitter.com": "X (t.co)",
  "google.com": "Google",
  "bing.com": "Bing",
  "chatgpt.com": "ChatGPT",
  "chat.openai.com": "ChatGPT",
  "github.com": "GitHub",
};

export function resolveSource({ utm, referrer, host }) {
  const u = typeof utm === "string" ? utm.trim().slice(0, 60) : "";
  if (u) return u;
  const ref = typeof referrer === "string" ? referrer.trim() : "";
  if (!ref) return "直接访问";
  try {
    const h = new URL(ref).hostname.toLowerCase().replace(/^www\./, "");
    if (!h) return "直接访问";
    if (host && h === String(host).toLowerCase().replace(/^www\./, "")) return "站内跳转";
    for (const [k, v] of Object.entries(SOURCE_NAMES)) {
      if (h === k || h.endsWith("." + k)) return v;
    }
    if (/^google\./.test(h) || /\.google\./.test(h)) return "Google";
    return h;
  } catch {
    return "直接访问";
  }
}

function cleanPath(raw) {
  let p = typeof raw === "string" ? raw.trim() : "";
  if (!p.startsWith("/")) p = "/";
  p = p.split("#")[0].split("?")[0];
  if (p.length > 200) p = p.slice(0, 200);
  return p || "/";
}

function isAdminPath(p) {
  return /^\/admin(\/|$)/.test(p || "");
}

/** POST /api/track — public, fire-and-forget visit detail. Never affects existing counters. */
export async function handleTrack(request, env, json) {
  const ua = request.headers.get("User-Agent") || "";
  if (isBotUA(ua)) return json(request, { ok: true, ignored: "bot" });
  const body = await readBody(request);
  const kind = body.kind === "ping" || body.kind === "download" ? body.kind : body.kind === "view" ? "view" : null;
  if (!kind) return json(request, { ok: false, error: "invalid_kind" }, 400);
  if (kind === "view" && body.engaged !== true) return json(request, { ok: true, ignored: "not_engaged" });
  const path = cleanPath(body.path);
  if (isAdminPath(path)) return json(request, { ok: true, ignored: "admin" });
  let clientId = typeof body.clientId === "string" ? body.clientId.trim().toLowerCase() : "";
  if (!UUID_RE.test(clientId)) clientId = crypto.randomUUID();

  await ensureAdminSchema(env.DB);
  const now = Date.now();

  if (kind === "ping") {
    // Keep the visitor "online" and follow them to the page they are on now.
    const last = await env.DB
      .prepare("SELECT id FROM analytics_events WHERE client_id = ?1 AND kind IN ('view','ping') ORDER BY created_at DESC LIMIT 1")
      .bind(clientId)
      .first();
    if (!last) return json(request, { ok: true, ignored: "no_view" });
  }

  const host = new URL(request.url).hostname;
  const source = kind === "view" ? resolveSource({ utm: body.utm, referrer: body.referrer, host }) : null;
  const referrer = typeof body.referrer === "string" ? body.referrer.slice(0, 300) : null;
  const button = kind === "download" && typeof body.button === "string" ? body.button.trim().slice(0, 80) : null;
  const country = (request.cf && request.cf.country) || request.headers.get("CF-IPCountry") || null;

  await env.DB
    .prepare(
      "INSERT INTO analytics_events (id, client_id, kind, path, referrer, source, device, country, button, created_at, day_key) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
    )
    .bind(crypto.randomUUID(), clientId, kind, path, referrer, source, parseDevice(ua), country, button, now, mytDayKey(now))
    .run();
  return json(request, { ok: true });
}

async function sendAdminCodeEmail(env, email, code) {
  if (!env.RESEND_API_KEY) throw new Error("mailer_unconfigured");
  const subject = code + " 是你的 Token Counter 后台登录验证码";
  const text = "你正在登录 Token Counter 后台。\n\n    " + code + "\n\n验证码 10 分钟内有效，仅可使用一次。\n如果不是你本人操作，可以安全忽略这封邮件。\n\n— Token Counter · https://tokencounter.chuzoly.com/admin/";
  const html = '<!doctype html><html lang="zh-CN"><body style="margin:0;padding:24px;background:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#111">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">' +
    '<table role="presentation" width="100%" style="max-width:480px;background:#fff;border-radius:14px;border:1px solid #e6e8ec;padding:28px" cellpadding="0" cellspacing="0">' +
    '<tr><td style="font-size:18px;font-weight:700;padding-bottom:14px">Token Counter 后台</td></tr>' +
    '<tr><td style="font-size:15px;line-height:1.55;color:#222;padding-bottom:16px">你正在登录 Token Counter 后台，请输入下方 6 位验证码：</td></tr>' +
    '<tr><td align="center" style="padding:8px 0 20px"><div style="display:inline-block;font-family:SFMono-Regular,Menlo,Consolas,monospace;font-size:36px;font-weight:700;letter-spacing:10px;padding:14px 22px 14px 32px;border-radius:12px;background:#f0f2f5;color:#111">' + code + "</div></td></tr>" +
    '<tr><td style="font-size:14px;line-height:1.5;color:#333;padding-bottom:10px">验证码 10 分钟内有效，仅可使用一次。</td></tr>' +
    '<tr><td style="font-size:13px;line-height:1.5;color:#555">如果不是你本人操作，可以安全忽略这封邮件。</td></tr>' +
    "</table></td></tr></table></body></html>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to: email, subject, html, text }),
  });
  if (!res.ok) throw new Error("resend_error_" + res.status);
}

async function handleAdminRequestCode(request, env, json) {
  const body = await readBody(request);
  const email = normalizeEmail(body.email);
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return json(request, { error: "invalid_email" }, 400);
  if (email !== ADMIN_EMAIL) return json(request, { error: "forbidden" }, 403);
  await ensureAdminSchema(env.DB);
  const db = env.DB;
  const now = Date.now();
  const recent = await db.prepare("SELECT created_at FROM admin_otps WHERE email = ?1 ORDER BY created_at DESC LIMIT 1").bind(email).first();
  if (recent && now - Number(recent.created_at) < OTP_COOLDOWN_MS) {
    return json(request, { error: "rate_limited", retryAfterSec: Math.max(1, Math.ceil((OTP_COOLDOWN_MS - (now - Number(recent.created_at))) / 1000)) }, 429);
  }
  const hourly = await db.prepare("SELECT COUNT(*) AS n FROM admin_otps WHERE email = ?1 AND created_at > ?2").bind(email, now - 3600 * 1000).first();
  if (Number(hourly?.n ?? 0) >= OTP_HOURLY_MAX) return json(request, { error: "rate_limited", retryAfterSec: 3600 }, 429);

  const code = generateLoginCode();
  const salt = randomHex(8);
  const codeHash = salt + "." + (await sha256Hex(salt + ":" + email + ":" + code));
  await db.prepare("UPDATE admin_otps SET used = 1 WHERE email = ?1 AND used = 0").bind(email).run();
  await db
    .prepare("INSERT INTO admin_otps (id, email, code_hash, expires_at, attempts, used, created_at) VALUES (?1, ?2, ?3, ?4, 0, 0, ?5)")
    .bind(crypto.randomUUID(), email, codeHash, now + OTP_TTL_MS, now)
    .run();
  try {
    await sendAdminCodeEmail(env, email, code);
  } catch {
    return json(request, { error: "email_send_failed" }, 502);
  }
  return json(request, { ok: true, expiresInSec: Math.round(OTP_TTL_MS / 1000) });
}

async function handleAdminVerifyCode(request, env, json) {
  const body = await readBody(request);
  const email = normalizeEmail(body.email);
  const code = cleanCode(body.code);
  if (!email || !EMAIL_RE.test(email)) return json(request, { error: "invalid_email" }, 400);
  if (email !== ADMIN_EMAIL) return json(request, { error: "forbidden" }, 403);
  if (!/^[0-9]{6}$/.test(code)) return json(request, { error: "invalid_code" }, 400);
  await ensureAdminSchema(env.DB);
  const db = env.DB;
  const now = Date.now();
  const otp = await db
    .prepare("SELECT id, code_hash, expires_at, attempts FROM admin_otps WHERE email = ?1 AND used = 0 ORDER BY created_at DESC LIMIT 1")
    .bind(email)
    .first();
  if (!otp || Number(otp.expires_at) < now) return json(request, { error: "code_expired" }, 400);
  if (Number(otp.attempts) >= OTP_MAX_ATTEMPTS) {
    await db.prepare("UPDATE admin_otps SET used = 1 WHERE id = ?1").bind(otp.id).run();
    return json(request, { error: "too_many_attempts" }, 429);
  }
  const stored = String(otp.code_hash || "");
  const dot = stored.indexOf(".");
  if (dot <= 0) return json(request, { error: "invalid_code" }, 400);
  const salt = stored.slice(0, dot);
  const expected = salt + "." + (await sha256Hex(salt + ":" + email + ":" + code));
  if (!timingSafeEqualStr(stored, expected)) {
    const next = Number(otp.attempts) + 1;
    await db
      .prepare("UPDATE admin_otps SET attempts = ?1, used = CASE WHEN ?1 >= ?2 THEN 1 ELSE used END WHERE id = ?3")
      .bind(next, OTP_MAX_ATTEMPTS, otp.id)
      .run();
    return json(request, { error: next >= OTP_MAX_ATTEMPTS ? "too_many_attempts" : "invalid_code" }, next >= OTP_MAX_ATTEMPTS ? 429 : 400);
  }
  await db.prepare("UPDATE admin_otps SET used = 1 WHERE email = ?1 AND used = 0").bind(email).run();
  const token = randomHex(32);
  await db
    .prepare("INSERT INTO admin_sessions (token_hash, email, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(await sha256Hex(token), email, now, now + ADMIN_SESSION_MS)
    .run();
  await db.prepare("DELETE FROM admin_sessions WHERE expires_at < ?1").bind(now).run().catch(() => {});
  return json(request, { ok: true, token, email, expiresAt: new Date(now + ADMIN_SESSION_MS).toISOString() });
}

function bearer(request) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const t = auth.slice(7).trim();
  return t.length >= 16 && t.length <= 256 ? t : null;
}

/** Returns the admin session row or null. Only ADMIN_EMAIL sessions are accepted. */
export async function authenticateAdmin(request, db) {
  const token = bearer(request);
  if (!token) return null;
  await ensureAdminSchema(db);
  const row = await db
    .prepare("SELECT token_hash, email, expires_at FROM admin_sessions WHERE token_hash = ?1")
    .bind(await sha256Hex(token))
    .first();
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) return null;
  if (normalizeEmail(row.email) !== ADMIN_EMAIL) return null;
  return row;
}

async function handleAdminLogout(request, env, json) {
  const token = bearer(request);
  if (token) {
    await ensureAdminSchema(env.DB);
    await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?1").bind(await sha256Hex(token)).run();
  }
  return json(request, { ok: true });
}

// ---------- Stripe (read-only, filtered to Token Counter Pro) ----------

async function stripeGet(key, path) {
  try {
    const res = await fetch("https://api.stripe.com/v1" + path, { headers: { Authorization: "Bearer " + key } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: data?.error?.message || "stripe_http_" + res.status };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, status: 0, error: String(e && e.message ? e.message : e) };
  }
}

function isTcCheckout(s) {
  if (!s) return false;
  if (s.metadata && s.metadata.product === "token-counter-pro") return true;
  const urls = [s.success_url, s.cancel_url].filter(Boolean).join(" ");
  return urls.includes("tokencounter.chuzoly.com");
}

function isTcSubscription(sub) {
  if (!sub) return false;
  if (sub.metadata && sub.metadata.product === "token-counter-pro") return true;
  const items = sub.items?.data || [];
  return items.some((it) => it?.price && (TC_PRICES[it.price.id] || it.price.product === TC_PRODUCT_ID));
}

function subInterval(sub) {
  const items = sub.items?.data || [];
  for (const it of items) {
    if (it?.price && TC_PRICES[it.price.id]) return TC_PRICES[it.price.id];
    if (it?.price?.recurring?.interval) return it.price.recurring.interval;
  }
  return null;
}

async function listAll(key, base, maxPages = 5) {
  const out = [];
  let startingAfter = null;
  for (let i = 0; i < maxPages; i++) {
    const sep = base.includes("?") ? "&" : "?";
    const r = await stripeGet(key, base + sep + "limit=100" + (startingAfter ? "&starting_after=" + startingAfter : ""));
    if (!r.ok) return { ok: false, error: r.error, status: r.status, data: out };
    const arr = r.data?.data || [];
    out.push(...arr);
    if (!r.data?.has_more || arr.length === 0) break;
    startingAfter = arr[arr.length - 1].id;
  }
  return { ok: true, data: out };
}

export async function readStripeRevenue(env) {
  const key = env.STRIPE_SECRET_KEY;
  const result = {
    configured: Boolean(key),
    source: null,
    currency: "USD",
    totalCents: 0,
    last30dCents: 0,
    payments: 0,
    activeSubs: 0,
    monthlySubs: 0,
    yearlySubs: 0,
    mrrCents: 0,
    recent: [],
    notes: [],
    errors: {},
  };
  if (!key) {
    result.notes.push("Stripe 密钥未配置");
    return result;
  }
  const now = Date.now();
  const since30 = now - 30 * 86400000;

  const [subs, sessions, charges, intents, balance] = await Promise.all([
    listAll(key, "/subscriptions?status=all"),
    listAll(key, "/checkout/sessions?status=complete"),
    listAll(key, "/charges"),
    listAll(key, "/payment_intents"),
    stripeGet(key, "/balance"),
  ]);

  // Subscriptions -> active Pro count, MRR, and customer ids that belong to Token Counter.
  const tcCustomers = new Set();
  if (subs.ok) {
    for (const s of subs.data) {
      if (!isTcSubscription(s)) continue;
      if (typeof s.customer === "string") tcCustomers.add(s.customer);
      if (s.status === "active" || s.status === "trialing") {
        result.activeSubs++;
        const iv = subInterval(s);
        if (iv === "year") {
          result.yearlySubs++;
          result.mrrCents += Math.round(1900 / 12);
        } else {
          result.monthlySubs++;
          result.mrrCents += 299;
        }
      }
    }
  } else {
    result.errors.subscriptions = subs.error;
  }

  const payments = [];
  const tcSessions = sessions.ok ? sessions.data.filter(isTcCheckout) : [];
  if (!sessions.ok) result.errors.checkoutSessions = sessions.error;
  for (const s of tcSessions) {
    if (typeof s.customer === "string") tcCustomers.add(s.customer);
  }

  if (charges.ok) {
    result.source = "charges";
    for (const c of charges.data) {
      if (!c.paid || c.status !== "succeeded") continue;
      const cust = typeof c.customer === "string" ? c.customer : null;
      const meta = c.metadata || {};
      const mine = meta.product === "token-counter-pro" || (cust && tcCustomers.has(cust)) || /token counter/i.test(c.description || "");
      if (!mine) continue;
      payments.push({
        id: c.id,
        amountCents: Number(c.amount || 0) - Number(c.amount_refunded || 0),
        currency: String(c.currency || "usd").toUpperCase(),
        created: Number(c.created) * 1000,
        email: c.billing_details?.email || c.receipt_email || null,
      });
    }
  } else {
    result.errors.charges = charges.error;
    if (intents.ok) {
      result.source = "payment_intents";
      for (const p of intents.data) {
        if (p.status !== "succeeded") continue;
        const cust = typeof p.customer === "string" ? p.customer : null;
        const meta = p.metadata || {};
        const mine = meta.product === "token-counter-pro" || (cust && tcCustomers.has(cust)) || /token counter/i.test(p.description || "");
        if (!mine) continue;
        payments.push({
          id: p.id,
          amountCents: Number(p.amount_received || p.amount || 0),
          currency: String(p.currency || "usd").toUpperCase(),
          created: Number(p.created) * 1000,
          email: p.receipt_email || null,
        });
      }
    } else {
      result.errors.paymentIntents = intents.error;
    }
    if (!result.source && sessions.ok) result.source = "checkout_sessions";
  }

  // Paid checkout sessions are the most reliable product filter; use them when charge-level data found nothing.
  if (payments.length === 0 && sessions.ok) {
    const paid = tcSessions.filter((s) => s.payment_status === "paid");
    if (paid.length > 0 || !result.source) {
      if (paid.length > 0) result.source = "checkout_sessions";
      for (const s of paid) {
        payments.push({
          id: s.id,
          amountCents: Number(s.amount_total || 0),
          currency: String(s.currency || "usd").toUpperCase(),
          created: Number(s.created) * 1000,
          email: s.customer_details?.email || s.customer_email || null,
        });
      }
    }
  }

  payments.sort((a, b) => b.created - a.created);
  for (const p of payments) {
    result.totalCents += p.amountCents;
    result.payments++;
    if (p.created >= since30) result.last30dCents += p.amountCents;
  }
  result.recent = payments.slice(0, 10);
  if (balance.ok) {
    const pick = (arr) => (arr || []).reduce((acc, b) => acc + Number(b.amount || 0), 0);
    result.balance = { availableCents: pick(balance.data.available), pendingCents: pick(balance.data.pending), currency: String(balance.data.available?.[0]?.currency || "usd").toUpperCase(), shared: true };
  } else {
    result.errors.balance = balance.error;
  }
  return result;
}

async function readGithubStars() {
  try {
    const res = await fetch("https://api.github.com/repos/Chuzoly/token-counter", {
      headers: { "User-Agent": "token-counter-admin", Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return null;
    const d = await res.json();
    return { stars: Number(d.stargazers_count ?? 0), forks: Number(d.forks_count ?? 0), url: "https://github.com/Chuzoly/token-counter" };
  } catch {
    return null;
  }
}

function realMinus(total, base) {
  return Math.max(0, Number(total || 0) - base);
}

async function buildOverview(env) {
  const db = env.DB;
  await ensureAdminSchema(db);
  const now = Date.now();
  const today = mytDayKey(now);
  const monthKey = new Date(now).toISOString().slice(0, 7);

  const [visitors, downloads, users, trims, savings, online, detail] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS n FROM visitors").first(),
    db.prepare("SELECT COALESCE((SELECT value FROM counters WHERE key = 'downloads'), 0) AS n").first(),
    db.prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN plan = 'pro' THEN 1 ELSE 0 END) AS pro FROM email_users WHERE verified_at IS NOT NULL").first(),
    db.prepare("SELECT COALESCE(SUM(CASE WHEN trim_month = ?1 THEN trim_count ELSE 0 END), 0) AS month_n, COALESCE(SUM(trim_count), 0) AS all_n FROM email_users").bind(monthKey).first(),
    db.prepare("SELECT COALESCE(SUM(trims_count), 0) AS trims, COALESCE(SUM(tokens_saved), 0) AS tokens FROM savings_monthly").first(),
    db.prepare("SELECT COUNT(*) AS n FROM visitors WHERE last_seen >= ?1").bind(now - ONLINE_WINDOW_MS).first(),
    db.prepare("SELECT COUNT(DISTINCT client_id) AS n FROM analytics_events WHERE kind IN ('view','ping') AND created_at >= ?1").bind(now - ONLINE_WINDOW_MS).first(),
  ]);

  // Cumulative visitors by first-seen day (MYT), baseline removed from 2026-12-18.
  const byDay = await db
    .prepare("SELECT date(first_seen/1000, 'unixepoch', '+8 hours') AS day, COUNT(*) AS n FROM visitors GROUP BY day ORDER BY day")
    .all();
  const dayMap = new Map((byDay.results || []).map((r) => [r.day, Number(r.n)]));
  const startDay = "2026-12-18";
  const cumulative = [];
  let running = 0;
  for (let d = startDay; d <= today; d = dayKeyAdd(d, 1)) {
    let n = dayMap.get(d) || 0;
    if (d === startDay) n = Math.max(0, n - BASELINE.visitors);
    running += n;
    cumulative.push({ day: d, newVisitors: n, cumulative: running });
  }

  const totalVisitors = Number(visitors?.n ?? 0);
  const totalDownloads = Number(downloads?.n ?? 0);
  const totalUsers = Number(users?.n ?? 0);
  const allTrims = Number(trims?.all_n ?? 0);

  return {
    generatedAt: new Date(now).toISOString(),
    today,
    monthKey,
    baseline: BASELINE,
    kpi: {
      visitorsReal: realMinus(totalVisitors, BASELINE.visitors),
      visitorsTotal: totalVisitors,
      downloadsReal: realMinus(totalDownloads, BASELINE.downloads),
      downloadsTotal: totalDownloads,
      usersReal: realMinus(totalUsers, BASELINE.emailUsers),
      usersTotal: totalUsers,
      proUsers: Number(users?.pro ?? 0),
      aiTrimsMonth: Number(trims?.month_n ?? 0),
      aiTrimsReal: realMinus(allTrims, BASELINE.aiTrims),
      aiTrimsTotal: allTrims,
      localTrims: Number(savings?.trims ?? 0),
      tokensSaved: Number(savings?.tokens ?? 0),
      onlineLegacy: Number(online?.n ?? 0),
      onlineDetail: Number(detail?.n ?? 0),
    },
    cumulative,
  };
}

async function buildOnline(env) {
  const db = env.DB;
  await ensureAdminSchema(db);
  const now = Date.now();
  const rows = await db
    .prepare(
      "SELECT client_id, kind, path, source, device, country, created_at FROM analytics_events " +
        "WHERE kind IN ('view','ping') AND created_at >= ?1 ORDER BY created_at DESC LIMIT 500",
    )
    .bind(now - ONLINE_WINDOW_MS)
    .all();
  const seen = new Map();
  for (const r of rows.results || []) {
    if (!seen.has(r.client_id)) seen.set(r.client_id, { ...r });
  }
  // Source comes from the visitor's latest view (pings carry no source).
  const list = [];
  for (const [cid, r] of seen) {
    let source = r.source;
    if (!source) {
      const v = await db
        .prepare("SELECT source FROM analytics_events WHERE client_id = ?1 AND kind = 'view' ORDER BY created_at DESC LIMIT 1")
        .bind(cid)
        .first();
      source = v?.source || "直接访问";
    }
    list.push({
      id: cid.slice(0, 6),
      path: r.path || "/",
      source,
      device: r.device || "未知设备",
      country: r.country || null,
      lastSeen: Number(r.created_at),
      minutesAgo: Math.max(0, Math.floor((now - Number(r.created_at)) / 60000)),
    });
  }
  const legacy = await db.prepare("SELECT COUNT(*) AS n FROM visitors WHERE last_seen >= ?1").bind(now - ONLINE_WINDOW_MS).first();
  return { count: list.length, legacyActive: Number(legacy?.n ?? 0), visitors: list, windowMinutes: 5 };
}

async function buildTraffic(env) {
  const db = env.DB;
  await ensureAdminSchema(db);
  const now = Date.now();
  const today = mytDayKey(now);
  const start14 = dayKeyAdd(today, -13);
  const start7ms = dayKeyStartMs(dayKeyAdd(today, -6));

  const [views, newVisitors, pages, sources, devices, countries, buttons, downloadsByDay, firstDetail] = await Promise.all([
    db.prepare("SELECT day_key AS day, COUNT(*) AS views, COUNT(DISTINCT client_id) AS visitors FROM analytics_events WHERE kind = 'view' AND day_key >= ?1 GROUP BY day_key").bind(start14).all(),
    db.prepare("SELECT date(first_seen/1000, 'unixepoch', '+8 hours') AS day, COUNT(*) AS n FROM visitors WHERE first_seen >= ?1 GROUP BY day").bind(dayKeyStartMs(start14)).all(),
    db.prepare("SELECT path, COUNT(*) AS views, COUNT(DISTINCT client_id) AS visitors FROM analytics_events WHERE kind = 'view' AND created_at >= ?1 GROUP BY path ORDER BY views DESC LIMIT 15").bind(start7ms).all(),
    db.prepare("SELECT COALESCE(source, '直接访问') AS source, COUNT(*) AS views, COUNT(DISTINCT client_id) AS visitors FROM analytics_events WHERE kind = 'view' AND created_at >= ?1 GROUP BY source ORDER BY visitors DESC LIMIT 15").bind(start7ms).all(),
    db.prepare("SELECT COALESCE(device, '未知设备') AS device, COUNT(DISTINCT client_id) AS visitors FROM analytics_events WHERE kind = 'view' AND created_at >= ?1 GROUP BY device ORDER BY visitors DESC LIMIT 15").bind(start7ms).all(),
    db.prepare("SELECT COALESCE(country, '未知') AS country, COUNT(DISTINCT client_id) AS visitors FROM analytics_events WHERE kind = 'view' AND created_at >= ?1 GROUP BY country ORDER BY visitors DESC LIMIT 20").bind(start7ms).all(),
    db.prepare("SELECT COALESCE(button, '未知按钮') AS button, COUNT(*) AS clicks FROM analytics_events WHERE kind = 'download' GROUP BY button ORDER BY clicks DESC LIMIT 20").all(),
    db.prepare("SELECT day_key AS day, COUNT(*) AS clicks FROM analytics_events WHERE kind = 'download' AND day_key >= ?1 GROUP BY day_key").bind(start14).all(),
    db.prepare("SELECT MIN(created_at) AS t FROM analytics_events").first(),
  ]);

  const vMap = new Map((views.results || []).map((r) => [r.day, r]));
  const nMap = new Map((newVisitors.results || []).map((r) => [r.day, Number(r.n)]));
  const dMap = new Map((downloadsByDay.results || []).map((r) => [r.day, Number(r.clicks)]));
  const daily = [];
  for (let d = start14; d <= today; d = dayKeyAdd(d, 1)) {
    let nv = nMap.get(d) || 0;
    if (d === "2026-12-18") nv = Math.max(0, nv - BASELINE.visitors);
    daily.push({
      day: d,
      views: Number(vMap.get(d)?.views ?? 0),
      visitors: Number(vMap.get(d)?.visitors ?? 0),
      newVisitors: nv,
      downloadClicks: dMap.get(d) || 0,
    });
  }
  const todayRow = daily[daily.length - 1] || { views: 0, visitors: 0, newVisitors: 0 };
  const dl = await db.prepare("SELECT COALESCE((SELECT value FROM counters WHERE key = 'downloads'), 0) AS n").first();
  return {
    detailSince: DETAIL_SINCE,
    firstDetailAt: firstDetail?.t ? new Date(Number(firstDetail.t)).toISOString() : null,
    today: todayRow,
    daily,
    pages: pages.results || [],
    sources: sources.results || [],
    devices: devices.results || [],
    countries: countries.results || [],
    downloadButtons: buttons.results || [],
    downloadClicksReal: realMinus(Number(dl?.n ?? 0), BASELINE.downloads),
    downloadClicksTotal: Number(dl?.n ?? 0),
  };
}

async function buildUsers(env) {
  const db = env.DB;
  const now = Date.now();
  const monthKey = new Date(now).toISOString().slice(0, 7);
  const [users, feedback] = await Promise.all([
    db.prepare(
      "SELECT id, email, created_at, verified_at, plan, pro_status, pro_current_period_end, trim_month, trim_count, stripe_subscription_id, language " +
        "FROM email_users ORDER BY created_at DESC LIMIT 200",
    ).all(),
    db.prepare("SELECT id, email, category, message, source, created_at FROM feedback ORDER BY created_at DESC LIMIT 100").all(),
  ]);
  const list = (users.results || []).map((u) => ({
    email: u.email,
    createdAt: Number(u.created_at),
    verified: Boolean(u.verified_at),
    plan: u.plan === "pro" ? "pro" : "free",
    proStatus: u.pro_status || null,
    proCurrentPeriodEnd: u.pro_current_period_end ? new Date(Number(u.pro_current_period_end)).toISOString() : null,
    trimsThisMonth: u.trim_month === monthKey ? Number(u.trim_count || 0) : 0,
    isOwner: normalizeEmail(u.email) === ADMIN_EMAIL,
    language: u.language || "en",
  }));
  const verified = list.filter((u) => u.verified);
  return {
    monthKey,
    total: verified.length,
    real: realMinus(verified.length, BASELINE.emailUsers),
    pro: verified.filter((u) => u.plan === "pro").length,
    users: list,
    feedback: (feedback.results || []).map((f) => ({
      email: f.email,
      category: f.category,
      message: f.message,
      source: f.source,
      createdAt: Number(f.created_at),
    })),
  };
}

async function handleAdminData(request, env, json) {
  const session = await authenticateAdmin(request, env.DB);
  if (!session) return json(request, { error: "unauthorized" }, 401);
  const [overview, online, traffic, users, revenue, github] = await Promise.all([
    buildOverview(env),
    buildOnline(env),
    buildTraffic(env),
    buildUsers(env),
    readStripeRevenue(env),
    readGithubStars(),
  ]);
  return json(request, { ok: true, overview, online, traffic, users, revenue, github });
}

async function handleAdminOnline(request, env, json) {
  const session = await authenticateAdmin(request, env.DB);
  if (!session) return json(request, { error: "unauthorized" }, 401);
  return json(request, { ok: true, online: await buildOnline(env) });
}

/**
 * Returns a Response if the request targets an admin/track route, otherwise null.
 * json(request, body, status) is the worker's JSON responder.
 */
export async function routeAdmin(request, env, path, json) {
  if (path === "/api/track" && request.method === "POST") return handleTrack(request, env, json);
  if (!path.startsWith("/api/admin/")) return null;
  if (path === "/api/admin/request-code" && request.method === "POST") return handleAdminRequestCode(request, env, json);
  if (path === "/api/admin/verify-code" && request.method === "POST") return handleAdminVerifyCode(request, env, json);
  if (path === "/api/admin/logout" && request.method === "POST") return handleAdminLogout(request, env, json);
  if (path === "/api/admin/session" && request.method === "GET") {
    const s = await authenticateAdmin(request, env.DB);
    return s ? json(request, { ok: true, email: s.email }) : json(request, { error: "unauthorized" }, 401);
  }
  if (path === "/api/admin/data" && request.method === "GET") return handleAdminData(request, env, json);
  if (path === "/api/admin/online" && request.method === "GET") return handleAdminOnline(request, env, json);
  return json(request, { error: "not_found" }, 404);
}
