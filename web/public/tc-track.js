/* Token Counter lightweight visit detail tracker (admin dashboard).
   Sends a page view only after a real interaction (scroll / click / touch / key),
   so crawlers and link previews are not counted. Never runs on /admin/. */
(function () {
  try {
    var path = location.pathname || "/";
    if (/^\/admin(\/|$)/.test(path)) return;
    try { if (localStorage.getItem("tc_admin_session")) return; } catch (e) {}
    var ua = navigator.userAgent || "";
    if (navigator.webdriver) return;
    if (/bot|crawl|spider|slurp|headless|phantom|selenium|puppeteer|playwright|lighthouse|pagespeed|prerender/i.test(ua)) return;

    var ENDPOINT = "/api/track";
    var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    function clientId() {
      try {
        var v = localStorage.getItem("tc_client_id");
        if (v && UUID_RE.test(v)) return v.toLowerCase();
        var fresh = crypto && crypto.randomUUID ? crypto.randomUUID() : null;
        if (fresh) localStorage.setItem("tc_client_id", fresh);
        return fresh;
      } catch (e) { return null; }
    }
    function params() {
      try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(""); }
    }
    function send(payload) {
      try {
        var body = JSON.stringify(payload);
        if (navigator.sendBeacon) {
          var blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
          if (navigator.sendBeacon(ENDPOINT, blob)) return;
        }
        fetch(ENDPOINT, { method: "POST", body: body, keepalive: true, cache: "no-store", headers: { "Content-Type": "text/plain;charset=UTF-8" } }).catch(function () {});
      } catch (e) {}
    }
    var engaged = false;
    var cid = null;
    function engage() {
      if (engaged) return;
      engaged = true;
      EVENTS.forEach(function (n) { window.removeEventListener(n, engage, true); });
      cid = clientId();
      var q = params();
      send({
        kind: "view",
        clientId: cid,
        path: path,
        referrer: document.referrer || "",
        utm: q.get("utm_source") || q.get("ref") || q.get("source") || "",
        engaged: true
      });
      setInterval(function () {
        if (document.visibilityState === "visible") send({ kind: "ping", clientId: cid, path: location.pathname || "/" });
      }, 60000);
    }
    var EVENTS = ["scroll", "click", "touchstart", "keydown", "pointerdown", "wheel"];
    EVENTS.forEach(function (n) { window.addEventListener(n, engage, { capture: true, passive: true }); });

    document.addEventListener("click", function (ev) {
      try {
        var t = ev.target;
        var a = t && t.closest ? t.closest("a") : null;
        if (!a) return;
        var href = a.getAttribute("href") || "";
        var isStore = /chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons/i.test(href);
        var isZip = /\/downloads\/.*\.zip(\?|$)/i.test(href) || /\/api\/download/.test(href);
        if (!isStore && !isZip) return;
        if (!engaged) engage();
        var label = a.id || "";
        if (!label) {
          var p = location.pathname.replace(/\.html$/, "");
          label = (p === "/" || p === "/index" ? "home" : p.replace(/^\//, "")) + (isZip ? "-zip" : "-install");
        }
        send({ kind: "download", clientId: cid || clientId(), path: location.pathname || "/", button: label + (isZip && a.id ? " (zip)" : "") });
      } catch (e) {}
    }, true);
  } catch (e) {}
})();
