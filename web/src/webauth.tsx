import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  AUTH_LOCAL_KEY,
  AUTH_UPDATE_MESSAGE,
  normalizeAuthSession,
  normalizeSavings,
  type AuthSession,
  type CurrencyCode,
  type Language,
} from "@token-counter/core";
import { copy } from "./copy";
import { usePrefs } from "./prefs";

/** Live Chrome Web Store listing (primary install destination). */
export const CWS_URL = "https://chromewebstore.google.com/detail/token-counter/blaehpebfhndgahfflholaefjkbhacbj";
/** Manual ZIP kept only as a small fallback for developers / Edge. */
export const ZIP_FALLBACK_URL = "/downloads/token-counter-extension-v1.0.0.zip";
const DOWNLOAD_TRACK = "/api/download";

/**
 * Increment the download counter without navigating away. The stats endpoint
 * counts GET /api/download, so a keepalive fetch (redirect not followed) is used.
 */
export function trackInstallClick(refreshSoon?: () => void) {
  try {
    void fetch(DOWNLOAD_TRACK, { method: "GET", keepalive: true, redirect: "manual", cache: "no-store" }).catch(() => {});
  } catch { /* ignore */ }
  refreshSoon?.();
}

export type DownloadKind = "store" | "zip";

/**
 * Open the Chrome Web Store in a new tab. Returns false when the browser
 * blocked the popup (callers then show a clickable fallback link).
 * Note: "noopener" makes window.open return null even on success, so the
 * opener is cleared manually instead.
 */
export function openStoreTab(): boolean {
  try {
    const win = window.open(CWS_URL, "_blank");
    if (!win) return false;
    try { win.opener = null; } catch { /* ignore */ }
    return true;
  } catch {
    return false;
  }
}

function startZipDownload() {
  const a = document.createElement("a");
  a.href = ZIP_FALLBACK_URL;
  a.download = "";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function triggerZipDownload(refreshSoon: () => void) {
  openStoreTab();
  trackInstallClick(refreshSoon);
}

export function useAuth(prefs: { language: Language; currency: CurrencyCode }, refreshSoon: () => void) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [downloadAfter, setDownloadAfter] = useState(false);
  const [downloadKind, setDownloadKind] = useState<DownloadKind>("store");
  const [downloadReady, setDownloadReady] = useState<{ kind: DownloadKind; opened: boolean } | null>(null);
  const [verifyForFeedback, setVerifyForFeedback] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState<"month" | "year" | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [billingErr, setBillingErr] = useState("");
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewMsg, setPreviewMsg] = useState<{ text: string; err?: boolean } | null>(null);

  const syncToExtension = useCallback((next: AuthSession | null) => {
    try {
      if (next) {
        window.postMessage(
          {
            type: AUTH_UPDATE_MESSAGE,
            email: next.email,
            sessionToken: next.sessionToken,
            savings: next.savings,
            plan: next.plan,
            isPro: next.isPro,
            proStatus: next.proStatus,
            proCurrentPeriodEnd: next.proCurrentPeriodEnd,
            trimLimit: next.trimLimit,
            trimsUsed: next.trimsUsed,
            trimsRemaining: next.trimsRemaining,
            trimMonth: next.trimMonth,
            canManageBilling: next.canManageBilling,
          },
          window.location.origin,
        );
      } else {
        window.postMessage({ type: AUTH_UPDATE_MESSAGE, signedOut: true }, window.location.origin);
      }
    } catch { /* ignore */ }
  }, []);

  const persist = useCallback((next: AuthSession | null) => {
    setSession(next);
    try {
      if (next) localStorage.setItem(AUTH_LOCAL_KEY, JSON.stringify(next));
      else localStorage.removeItem(AUTH_LOCAL_KEY);
    } catch { /* ignore */ }
    syncToExtension(next);
  }, [syncToExtension]);

  useEffect(() => {
    let loaded: AuthSession | null = null;
    try {
      loaded = normalizeAuthSession(JSON.parse(localStorage.getItem(AUTH_LOCAL_KEY) || "null"));
    } catch {
      loaded = null;
    }
    if (loaded) {
      setSession(loaded);
      syncToExtension(loaded);
      void (async () => {
        try {
          const res = await fetch("/api/auth/me", {
            cache: "no-store",
            headers: { Authorization: `Bearer ${loaded!.sessionToken}`, Accept: "application/json" },
          });
          if (res.status === 401) {
            persist(null);
            return;
          }
          if (res.ok) {
            const data = (await res.json()) as Record<string, unknown>;
            const normalized = normalizeAuthSession({
              ...loaded,
              ...data,
              sessionToken: loaded!.sessionToken,
              savings: normalizeSavings(data.savings) ?? loaded!.savings,
              updatedAt: Date.now(),
            });
            if (normalized) persist(normalized);
          }
        } catch { /* offline */ }
      })();
    } else if (window.location.hash === "#verify") {
      setDownloadAfter(false);
      setModalOpen(true);
    }
  }, [persist, syncToExtension]);

  // Signed-in users: the install link opens the Chrome Web Store (new tab) and
  // the click records the download stat.
  const handleDownloadClick = useCallback(() => {
    trackInstallClick(refreshSoon);
  }, [refreshSoon]);

  // Signed-out users: every download / install button opens the email
  // sign-in modal; the download is unlocked after OTP verification.
  const requestDownload = useCallback((kind: DownloadKind = "store") => {
    setDownloadReady(null);
    if (session) {
      if (kind === "zip") startZipDownload();
      else openStoreTab();
      trackInstallClick(refreshSoon);
      return;
    }
    setDownloadKind(kind);
    setDownloadAfter(true);
    setVerifyForFeedback(false);
    setPendingCheckout(null);
    setModalOpen(true);
  }, [session, refreshSoon]);

  const launchCheckout = useCallback(async (activeSession: AuthSession, interval: "month" | "year") => {
    setCheckoutBusy(true);
    setBillingErr("");
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeSession.sessionToken}`,
          Accept: "application/json",
        },
        body: JSON.stringify({ interval }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setBillingErr(copy(prefs.language).plans.errCheckout);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setBillingErr(copy(prefs.language).plans.errCheckout);
    } finally {
      setCheckoutBusy(false);
    }
  }, [prefs.language]);

  const startCheckout = useCallback((interval: "month" | "year") => {
    setBillingErr("");
    if (session) {
      void launchCheckout(session, interval);
      return;
    }
    setDownloadAfter(false);
    setVerifyForFeedback(false);
    setPendingCheckout(interval);
    setModalOpen(true);
  }, [session, launchCheckout]);

  const openBillingPortal = useCallback(async () => {
    if (!session || portalBusy) return;
    setPortalBusy(true);
    setBillingErr("");
    try {
      const res = await fetch("/api/billing/portal", {
        method: "POST",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.sessionToken}`,
          Accept: "application/json",
        },
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setBillingErr(data.message || copy(prefs.language).plans.errPortal);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setBillingErr(copy(prefs.language).plans.errPortal);
    } finally {
      setPortalBusy(false);
    }
  }, [session, portalBusy, prefs.language]);

  const onVerified = useCallback((next: AuthSession) => {
    persist(next);
    setModalOpen(false);
    setVerifyForFeedback(false);
    if (pendingCheckout) {
      const interval = pendingCheckout;
      setPendingCheckout(null);
      void launchCheckout(next, interval);
      return;
    }
    if (downloadAfter) {
      setDownloadAfter(false);
      let opened = true;
      if (downloadKind === "zip") startZipDownload();
      else opened = openStoreTab();
      trackInstallClick(refreshSoon);
      setDownloadReady({ kind: downloadKind, opened });
    }
  }, [persist, pendingCheckout, launchCheckout, downloadAfter, downloadKind, refreshSoon]);

  /** Keep the stored session's AI trim quota in sync after POST /api/ai/trim. */
  const updateTrimQuota = useCallback((patch: { plan?: "free" | "pro"; used?: number; limit?: number | null; remaining?: number | null; trimMonth?: string }) => {
    setSession((prev) => {
      if (!prev) return prev;
      const isPro = patch.plan ? patch.plan === "pro" : Boolean(prev.isPro);
      const next: AuthSession = {
        ...prev,
        plan: isPro ? "pro" : "free",
        isPro,
        trimsUsed: typeof patch.used === "number" ? patch.used : prev.trimsUsed,
        trimLimit: isPro ? null : patch.limit === undefined ? prev.trimLimit : patch.limit,
        trimsRemaining: isPro ? null : patch.remaining === undefined ? prev.trimsRemaining : patch.remaining,
        trimMonth: patch.trimMonth ?? prev.trimMonth,
        updatedAt: Date.now(),
      };
      try { localStorage.setItem(AUTH_LOCAL_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      syncToExtension(next);
      return next;
    });
  }, [syncToExtension]);

  const clearSession = useCallback(() => {
    persist(null);
  }, [persist]);

  const signOut = useCallback(() => {
    setPreviewMsg(null);
    persist(null);
  }, [persist]);

  const sendPreview = useCallback(async () => {
    if (!session || previewBusy) return;
    const authText = copy(prefs.language).auth;
    setPreviewBusy(true);
    setPreviewMsg(null);
    try {
      const res = await fetch("/api/reports/send-preview", {
        method: "POST",
        cache: "no-store",
        headers: { Authorization: `Bearer ${session.sessionToken}`, Accept: "application/json" },
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setPreviewMsg({ text: data.error === "rate_limited" ? authText.errRateLimit : authText.errGeneric, err: true });
      } else {
        setPreviewMsg({ text: authText.previewSent });
      }
    } catch {
      setPreviewMsg({ text: authText.errGeneric, err: true });
    } finally {
      setPreviewBusy(false);
    }
  }, [session, previewBusy, prefs.language]);

  const recordSavings = useCallback(async (tokensSaved: number, usdSaved: number) => {
    if (!session || (tokensSaved <= 0 && usdSaved <= 0)) return;
    try {
      const res = await fetch("/api/savings/record", {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.sessionToken}`,
          Accept: "application/json",
        },
        body: JSON.stringify({
          tokensSaved: Math.round(tokensSaved),
          usdSaved,
          trimsCount: 1,
          language: prefs.language,
          currency: prefs.currency,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { savings?: unknown };
        const savings = normalizeSavings(data.savings);
        if (savings) {
          persist({ ...session, savings, updatedAt: Date.now() });
        }
      }
    } catch { /* ignore */ }
  }, [session, prefs.language, prefs.currency, persist]);

  return {
    session,
    modalOpen,
    downloadAfter,
    downloadKind,
    downloadReady,
    verifyForFeedback,
    pendingCheckout,
    checkoutBusy,
    portalBusy,
    billingErr,
    startCheckout,
    openBillingPortal,
    closeModal: () => {
      setModalOpen(false);
      setVerifyForFeedback(false);
      setPendingCheckout(null);
      setDownloadAfter(false);
    },
    closeDownloadReady: () => setDownloadReady(null),
    openVerify: () => {
      setDownloadAfter(false);
      setDownloadReady(null);
      setVerifyForFeedback(false);
      setModalOpen(true);
    },
    openFeedbackVerify: () => {
      setDownloadAfter(false);
      setDownloadReady(null);
      setVerifyForFeedback(true);
      setModalOpen(true);
    },
    handleDownloadClick,
    requestDownload,
    onVerified,
    signOut,
    sendPreview,
    previewBusy,
    previewMsg,
    recordSavings,
    updateTrimQuota,
    clearSession,
  };
}

export type AuthApi = ReturnType<typeof useAuth>;

/**
 * Download / install button used across the homepage and SEO pages.
 * Signed out: renders a <button> (no Chrome Web Store href in the DOM) that
 * opens the email sign-in modal. Signed in: renders the direct link as before.
 */
export function DownloadButton({
  authApi,
  className,
  id,
  kind = "store",
  children,
}: {
  authApi: AuthApi;
  className?: string;
  id?: string;
  kind?: DownloadKind;
  children: ReactNode;
}) {
  if (!authApi.session) {
    return (
      <button type="button" className={className} id={id} data-download-gate="signin" onClick={() => authApi.requestDownload(kind)}>
        {children}
      </button>
    );
  }
  if (kind === "zip") {
    return (
      <a className={className} id={id} href={ZIP_FALLBACK_URL} download onClick={() => trackInstallClick()}>
        {children}
      </a>
    );
  }
  return (
    <a className={className} id={id} href={CWS_URL} target="_blank" rel="noopener noreferrer" onClick={authApi.handleDownloadClick}>
      {children}
    </a>
  );
}

/** Shown after a download-gated sign-in: confirms the unlock and offers a fallback link. */
export function DownloadReadyModal({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const t = copy(prefs.language).auth;
  const ready = authApi.downloadReady;
  const close = authApi.closeDownloadReady;

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready, close]);

  if (!ready) return null;
  const isZip = ready.kind === "zip";
  return (
    <div className="modal-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="download-ready-title" id="download-ready-modal">
        <button type="button" className="modal-close" aria-label={t.close} onClick={close}>×</button>
        <h2 id="download-ready-title">{t.unlockedTitle}</h2>
        <p className="modal-sub">{isZip ? t.unlockedZipBody : ready.opened ? t.unlockedBody : t.unlockedBlockedBody}</p>
        <div className="modal-form">
          {isZip ? (
            <a className="btn btn-lg" href={ZIP_FALLBACK_URL} download id="download-ready-zip" onClick={close}>{t.unlockedZipCta}</a>
          ) : (
            <a className="btn btn-lg" href={CWS_URL} target="_blank" rel="noopener noreferrer" id="download-ready-store" onClick={close}>{t.unlockedCta}</a>
          )}
          {!isZip ? (
            <a className="zip-fallback download-ready-alt" href={ZIP_FALLBACK_URL} download id="download-ready-zip-alt">{t.unlockedZipCta}</a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function EmailVerifyModal({ authApi }: { authApi: AuthApi }) {
  const { prefs } = usePrefs();
  const t = copy(prefs.language).auth;
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") authApi.closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authApi]);

  function mapError(codeStr?: string) {
    if (codeStr === "invalid_email") return t.errInvalidEmail;
    if (codeStr === "invalid_code") return t.errInvalidCode;
    if (codeStr === "code_expired") return t.errExpired;
    if (codeStr === "rate_limited" || codeStr === "too_many_attempts") return t.errRateLimit;
    return t.errGeneric;
  }

  async function requestCode(event?: FormEvent) {
    event?.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes("@")) {
      setErr(t.errInvalidEmail);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/request-code", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: cleaned, language: prefs.language, currency: prefs.currency }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErr(mapError(data.error));
        return;
      }
      setStep("code");
      setCode("");
    } catch {
      setErr(t.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    const cleanedCode = code.replace(/\D/g, "");
    if (cleanedCode.length !== 6) {
      setErr(t.errInvalidCode);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          code: cleanedCode,
          language: prefs.language,
          currency: prefs.currency,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        sessionToken?: string;
        email?: string;
        savings?: unknown;
      };
      if (!res.ok || !data.sessionToken || !data.email) {
        setErr(mapError(data.error));
        return;
      }
      const nextSession = normalizeAuthSession({
        ...data,
        email: data.email,
        sessionToken: data.sessionToken,
        savings: normalizeSavings(data.savings),
        updatedAt: Date.now(),
      });
      if (nextSession) authApi.onVerified(nextSession);
    } catch {
      setErr(t.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) authApi.closeModal(); }}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="verify-modal-title" id="email-verify-modal">
        <button type="button" className="modal-close" aria-label={t.close} onClick={authApi.closeModal}>×</button>
        <h2 id="verify-modal-title">{authApi.pendingCheckout ? copy(prefs.language).plans.verifyGateTitle : authApi.downloadAfter ? t.modalTitle : authApi.verifyForFeedback ? copy(prefs.language).feedback.gateTitle : t.modalTitleVerify}</h2>
        <p className="modal-sub">{authApi.pendingCheckout ? copy(prefs.language).plans.verifyGateSub : authApi.downloadAfter ? t.downloadGateSub : t.modalSub}</p>
        {step === "email" ? (
          <form className="modal-form" onSubmit={(e) => void requestCode(e)}>
            <label className="modal-label">
              {t.emailLabel}
              <input
                id="verify-email-input"
                className="modal-input"
                type="email"
                required
                autoFocus
                autoComplete="email"
                placeholder={t.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </label>
            {err ? <p className="modal-error" role="alert">{err}</p> : null}
            <button type="submit" className="btn btn-lg" disabled={busy} id="verify-send-btn">
              {busy ? t.sending : t.sendCode}
            </button>
          </form>
        ) : (
          <form className="modal-form" onSubmit={(e) => void verifyCode(e)}>
            <p className="modal-sent">{t.codeSent} <strong>{email.trim()}</strong></p>
            <label className="modal-label">
              {t.codeLabel}
              <input
                id="verify-code-input"
                className="modal-input modal-code-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
                autoComplete="one-time-code"
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                disabled={busy}
              />
            </label>
            {err ? <p className="modal-error" role="alert">{err}</p> : null}
            <button type="submit" className="btn btn-lg" disabled={busy} id="verify-submit-btn">
              {busy ? t.verifying : authApi.downloadAfter ? t.verifyDownload : t.verifyOnly}
            </button>
            <div className="modal-row">
              <button type="button" className="modal-link" onClick={() => { setStep("email"); setErr(""); }}>{t.changeEmail}</button>
              <button type="button" className="modal-link" disabled={busy} onClick={() => void requestCode()}>{t.resend}</button>
            </div>
          </form>
        )}
        <p className="modal-privacy">{t.privacy}</p>
      </div>
    </div>
  );
}
