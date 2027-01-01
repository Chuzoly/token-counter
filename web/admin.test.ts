import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../stats-worker/worker.js";
import { ADMIN_EMAIL, isBotUA, parseDevice, resolveSource } from "../stats-worker/admin.js";

/** Minimal D1-compatible wrapper over node:sqlite. */
function makeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE visitors (client_id TEXT PRIMARY KEY, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL);
    CREATE TABLE counters (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
    CREATE TABLE email_users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, verified_at INTEGER, session_token_hash TEXT UNIQUE,
      language TEXT DEFAULT 'en', currency TEXT DEFAULT 'USD', unsubscribed INTEGER DEFAULT 0, unsubscribe_token TEXT,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free', stripe_customer_id TEXT, stripe_subscription_id TEXT, pro_status TEXT,
      pro_current_period_end INTEGER, trim_month TEXT, trim_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE email_otps (id TEXT PRIMARY KEY, email TEXT NOT NULL, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER DEFAULT 0, used INTEGER DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE savings_monthly (user_id TEXT NOT NULL, month_key TEXT NOT NULL, tokens_saved INTEGER DEFAULT 0, usd_saved REAL DEFAULT 0, trims_count INTEGER DEFAULT 0, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, month_key));
    CREATE TABLE feedback (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, email TEXT NOT NULL, category TEXT NOT NULL, message TEXT NOT NULL, source TEXT DEFAULT 'web', created_at INTEGER NOT NULL);
  `);
  const wrap = (sql: string, args: unknown[] = []) => ({
    bind: (...a: unknown[]) => wrap(sql, a),
    first: async () => db.prepare(sql).get(...(args as never[])) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(args as never[])) }),
    run: async () => {
      const r = db.prepare(sql).run(...(args as never[]));
      return { meta: { changes: Number(r.changes) } };
    },
  });
  return { db, prepare: (sql: string) => wrap(sql) };
}

const ORIGIN = "https://tokencounter.chuzoly.com";

async function call(env: unknown, path: string, init: RequestInit = {}) {
  const res = await (worker as { fetch: (r: Request, e: unknown) => Promise<Response> }).fetch(new Request(ORIGIN + path, init), env);
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text); } catch { /* ignore */ }
  return { status: res.status, body };
}

async function sha256Hex(input: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("admin auth gate", () => {
  let d1: ReturnType<typeof makeD1>;
  let env: Record<string, unknown>;
  let sent: { to: string }[];

  beforeEach(() => {
    d1 = makeD1();
    env = { DB: d1, RESEND_API_KEY: "test" };
    sent = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (String(url).includes("api.resend.com")) {
        sent.push({ to: JSON.parse(String(init?.body)).to });
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      }
      if (String(url).includes("api.stripe.com")) return new Response(JSON.stringify({ data: [], has_more: false }), { status: 200 });
      if (String(url).includes("api.github.com")) return new Response(JSON.stringify({ stargazers_count: 0 }), { status: 200 });
      return new Response("{}", { status: 404 });
    });
  });

  it("rejects a non-owner email requesting a code and sends no email", async () => {
    const r = await call(env, "/api/admin/request-code", { method: "POST", body: JSON.stringify({ email: "someone@example.com" }) });
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("forbidden");
    expect(sent).toHaveLength(0);
  });

  it("rejects a non-owner email verifying a code", async () => {
    const r = await call(env, "/api/admin/verify-code", { method: "POST", body: JSON.stringify({ email: "someone@example.com", code: "123456" }) });
    expect(r.status).toBe(403);
  });

  it("sends a code only to the owner and logs in with it", async () => {
    const r = await call(env, "/api/admin/request-code", { method: "POST", body: JSON.stringify({ email: ADMIN_EMAIL.toUpperCase() }) });
    expect(r.status).toBe(200);
    expect(sent).toEqual([{ to: ADMIN_EMAIL }]);
    // Recover the code by brute force against the stored hash is not possible; insert a known code instead.
    const salt = "abcd";
    const hash = salt + "." + (await sha256Hex(salt + ":" + ADMIN_EMAIL + ":654321"));
    d1.db.prepare("UPDATE admin_otps SET used = 1").run();
    d1.db.prepare("INSERT INTO admin_otps (id, email, code_hash, expires_at, attempts, used, created_at) VALUES ('x', ?, ?, ?, 0, 0, ?)").run(ADMIN_EMAIL, hash, Date.now() + 60000, Date.now());
    const bad = await call(env, "/api/admin/verify-code", { method: "POST", body: JSON.stringify({ email: ADMIN_EMAIL, code: "000000" }) });
    expect(bad.status).toBe(400);
    const ok = await call(env, "/api/admin/verify-code", { method: "POST", body: JSON.stringify({ email: ADMIN_EMAIL, code: "654321" }) });
    expect(ok.status).toBe(200);
    const token = String(ok.body.token);
    const data = await call(env, "/api/admin/data", { headers: { Authorization: "Bearer " + token } });
    expect(data.status).toBe(200);
    expect(data.body.ok).toBe(true);
    expect(data.body.overview).toBeTruthy();
    const out = await call(env, "/api/admin/logout", { method: "POST", headers: { Authorization: "Bearer " + token } });
    expect(out.status).toBe(200);
    const after = await call(env, "/api/admin/data", { headers: { Authorization: "Bearer " + token } });
    expect(after.status).toBe(401);
  });

  it("returns 401 and no data without a session", async () => {
    for (const p of ["/api/admin/data", "/api/admin/online", "/api/admin/session"]) {
      const r = await call(env, p);
      expect(r.status).toBe(401);
      expect(r.body.overview).toBeUndefined();
      expect(r.body.users).toBeUndefined();
      expect(r.body.online).toBeUndefined();
    }
  });

  it("returns 401 for an unknown or expired admin token", async () => {
    const r = await call(env, "/api/admin/data", { headers: { Authorization: "Bearer " + "a".repeat(64) } });
    expect(r.status).toBe(401);
    d1.db.exec("CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)");
    const tok = "b".repeat(64);
    d1.db.prepare("INSERT INTO admin_sessions VALUES (?, ?, ?, ?)").run(await sha256Hex(tok), ADMIN_EMAIL, 0, Date.now() - 1000);
    const e = await call(env, "/api/admin/data", { headers: { Authorization: "Bearer " + tok } });
    expect(e.status).toBe(401);
  });

  it("does not accept a normal site login session, even the owner's", async () => {
    const tok = "c".repeat(64);
    const now = Date.now();
    d1.db.prepare("INSERT INTO email_users (id, email, verified_at, session_token_hash, unsubscribe_token, created_at, updated_at) VALUES ('u1', ?, ?, ?, 'x', ?, ?)").run(ADMIN_EMAIL, now, await sha256Hex(tok), now, now);
    const r = await call(env, "/api/admin/data", { headers: { Authorization: "Bearer " + tok } });
    expect(r.status).toBe(401);
  });

  it("rejects an admin session row that belongs to another email", async () => {
    d1.db.exec("CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)");
    const tok = "d".repeat(64);
    d1.db.prepare("INSERT INTO admin_sessions VALUES (?, ?, ?, ?)").run(await sha256Hex(tok), "intruder@example.com", Date.now(), Date.now() + 100000);
    const r = await call(env, "/api/admin/data", { headers: { Authorization: "Bearer " + tok } });
    expect(r.status).toBe(401);
  });

  it("subtracts the Dec 18 baseline", async () => {
    const tok = "e".repeat(64);
    d1.db.exec("CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)");
    d1.db.prepare("INSERT INTO admin_sessions VALUES (?, ?, ?, ?)").run(await sha256Hex(tok), ADMIN_EMAIL, Date.now(), Date.now() + 100000);
    const t0 = Date.parse("2026-12-18T12:00:00+08:00");
    for (let i = 0; i < 40; i++) d1.db.prepare("INSERT INTO visitors VALUES (?, ?, ?)").run("v" + i, t0, t0);
    d1.db.prepare("INSERT INTO counters VALUES ('downloads', 21)").run();
    const r = await call(env, "/api/admin/data", { headers: { Authorization: "Bearer " + tok } });
    const k = (r.body.overview as { kpi: Record<string, number> }).kpi;
    expect(k.visitorsTotal).toBe(40);
    expect(k.visitorsReal).toBe(4);
    expect(k.downloadsReal).toBe(12);
  });
});

describe("visit tracking", () => {
  it("ignores bots, unengaged views and admin pages", async () => {
    const d1 = makeD1();
    const env = { DB: d1 };
    const post = (body: unknown, ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1") =>
      call(env, "/api/track", { method: "POST", body: JSON.stringify(body), headers: { "User-Agent": ua, "Content-Type": "text/plain" } });
    expect((await post({ kind: "view", engaged: true, path: "/" }, "Googlebot/2.1 (+http://www.google.com/bot.html)")).body.ignored).toBe("bot");
    expect((await post({ kind: "view", engaged: false, path: "/" })).body.ignored).toBe("not_engaged");
    expect((await post({ kind: "view", engaged: true, path: "/admin/" })).body.ignored).toBe("admin");
    const ok = await post({ kind: "view", engaged: true, path: "/claude-token-counter", referrer: "https://www.google.com/" , clientId: "11111111-1111-4111-8111-111111111111" });
    expect(ok.body.ok).toBe(true);
    const rows = d1.db.prepare("SELECT * FROM analytics_events").all() as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe("Google");
    expect(rows[0].device).toBe("iPhone · Safari");
    // tracking never touches the public visitor counter
    expect((d1.db.prepare("SELECT COUNT(*) AS n FROM visitors").get() as { n: number }).n).toBe(0);
  });

  it("parses devices, sources and bots", () => {
    expect(parseDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0")).toBe("Windows · Edge");
    expect(resolveSource({ utm: "", referrer: "https://t.co/abc", host: "tokencounter.chuzoly.com" })).toBe("X (t.co)");
    expect(resolveSource({ utm: "", referrer: "", host: "tokencounter.chuzoly.com" })).toBe("直接访问");
    expect(isBotUA("")).toBe(true);
    expect(isBotUA("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36")).toBe(false);
  });
});
