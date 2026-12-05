// One shared dashboard password (DASHBOARD_PASSWORD) with a signed session cookie. No password set: no login,
// as before (the dashboard then listens on this PC only). The OAuth return pages are NOT open: Google and
// TikTok send the browser back with its cookie (SameSite=Lax allows that), so a visitor without a session can
// reach nothing but the login page (api.js also serves the app icons, which that page shows).

const crypto = require('crypto');

const COOKIE = 'studio_session';
const MAX_MS = 30 * 24 * 60 * 60 * 1000; // a session ends this long after sign-in, however busy (SESSION_MAX_HOURS)
const IDLE_MS = 60 * 60 * 1000; // ... or after this long without use (SESSION_IDLE_MINUTES; 0 turns it off)
const RENEW_MS = 60 * 1000; // the last-use time in the cookie is rewritten at most this often
const POLL_HEADER = 'x-studio-poll'; // the dashboard's background refreshes: not use, so they keep no session alive
const MAX_FAILS = 5; // wrong passwords per address before it is locked out
const LOCK_MS = 15 * 60 * 1000;
const MIN_LENGTH = 8;

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest();
const hmac = (key, s) => crypto.createHmac('sha256', key).update(String(s)).digest('hex');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Only an on-site path may follow a login (never another site, never the login page itself). */
function safeNext(value) {
  const next = typeof value === 'string' ? value : '';
  return /^\/(?![/\\])[^\r\n]*$/.test(next) && !/^\/login(\?|$)/.test(next) ? next : '/';
}

function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

/** Links to the operator's policy pages (TERMS_URL, PRIVACY_URL); only web addresses are linked. */
function policyLinks({ termsUrl, privacyUrl }) {
  const links = [
    [termsUrl, 'Terms of Service'],
    [privacyUrl, 'Privacy Policy'],
  ]
    .filter(([url]) => /^https?:\/\//i.test(url || ''))
    .map(([url, label]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`);
  return links.length ? `<nav>${links.join('')}</nav>` : '';
}

function loginPage({ next, error, policies = '' }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in · Automation Studio</title>
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" href="/icon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>
:root{color-scheme:light dark;--bg:#f4f5f7;--card:#fff;--ink:#16191f;--muted:#5d6572;--line:#d5d9e0;--accent:#3b5bdb;--bad:#c92a2a}
@media (prefers-color-scheme:dark){:root{--bg:#12151a;--card:#1b1f27;--ink:#e8eaee;--muted:#9aa3b0;--line:#2e3440;--accent:#7c93ff;--bad:#ff8787}}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
form{width:min(360px,calc(100vw - 32px));background:var(--card);border:1px solid var(--line);border-radius:12px;padding:28px 24px;display:grid;gap:14px}
h1{margin:0;font-size:20px;display:flex;align-items:center;gap:12px}h1 img{border-radius:10px}p{margin:0;color:var(--muted);font-size:14px}
nav{display:flex;flex-wrap:wrap;gap:16px;font-size:13px}nav a{color:var(--accent)}
label{font-size:14px;font-weight:600;display:grid;gap:6px}
input[type=password]{font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit}
input[type=password]:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
button{font:inherit;font-weight:600;padding:10px 14px;border:0;border-radius:8px;background:var(--accent);color:#fff;cursor:pointer}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.err{color:var(--bad);font-size:14px}
</style></head><body>
<form method="post" action="/login">
<h1><img src="/icon-192.png" width="44" height="44" alt="">Automation Studio</h1>
<p>Enter the dashboard password.</p>
<input type="hidden" name="next" value="${esc(next)}">
<label>Password<input type="password" name="password" autocomplete="current-password" autofocus required></label>
${error ? `<div class="err" role="alert">${esc(error)}</div>` : ''}
<button type="submit">Sign in</button>
${policies}
</form></body></html>`;
}

/**
 * Returns null without a password, else { routes(app), gate }:
 *  - routes: GET/POST /login and POST /logout (register before the gate);
 *  - gate: lets signed-in requests through; /api gets 401, a page gets sent to /login (and back afterwards).
 */
function createAuth({ password, secureCookies = false, now = Date.now, termsUrl = '', privacyUrl = '', maxMs = MAX_MS, idleMs = IDLE_MS }) {
  const pw = String(password || '');
  const policies = policyLinks({ termsUrl, privacyUrl });
  const page = (opts) => loginPage({ ...opts, policies });
  if (!pw) return null;
  if (pw.length < MIN_LENGTH) throw new Error(`DASHBOARD_PASSWORD must be at least ${MIN_LENGTH} characters`);

  const key = crypto.createHmac('sha256', pw).update('studio-dashboard-session-v2').digest(); // a new password ends every session
  // The cookie is "<ends>.<lastUsed>.<signature>": <ends> is fixed at sign-in, <lastUsed> moves on with use.
  const sign = (exp, seen) => `${exp}.${seen}.${hmac(key, `${exp}.${seen}`)}`;
  const issue = () => sign(now() + maxMs, now());
  const parse = (token) => {
    const [exp, seen, sig, extra] = String(token || '').split('.');
    if (extra !== undefined || !/^\d+$/.test(exp || '') || !/^\d+$/.test(seen || '') || !sig) return null;
    const want = Buffer.from(hmac(key, `${exp}.${seen}`));
    const got = Buffer.from(sig);
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
    const t = now();
    if (Number(exp) <= t || (idleMs > 0 && t - Number(seen) >= idleMs)) return null;
    return { exp: Number(exp), seen: Number(seen) };
  };
  const cookieAttrs = `Path=/; HttpOnly; SameSite=Lax${secureCookies ? '; Secure' : ''}`;
  const setSession = (res, token, exp) =>
    res.set('Set-Cookie', `${COOKIE}=${token}; Max-Age=${Math.max(0, Math.floor((exp - now()) / 1000))}; ${cookieAttrs}`);
  const session = (req) => parse(readCookie(req.headers.cookie, COOKIE));
  const signedIn = (req) => Boolean(session(req));

  const fails = new Map(); // address -> { n, until }
  const locked = (ip) => {
    const f = fails.get(ip);
    if (!f) return false;
    if (f.until && f.until > now()) return true;
    if (f.until) fails.delete(ip);
    return false;
  };
  const failed = (ip) => {
    const f = fails.get(ip) || { n: 0, until: 0 };
    f.n += 1;
    if (f.n >= MAX_FAILS) {
      f.until = now() + LOCK_MS;
      f.n = 0;
    }
    fails.set(ip, f);
  };

  const noCache = (res) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
  };

  function routes(app) {
    const express = require('express');
    app.get('/login', (req, res) => {
      noCache(res);
      if (signedIn(req)) return res.redirect(safeNext(req.query.next));
      res.type('html').send(page({ next: safeNext(req.query.next) }));
    });

    app.post('/login', express.urlencoded({ extended: false, limit: '4kb' }), async (req, res) => {
      noCache(res);
      const next = safeNext(req.body && req.body.next);
      if (locked(req.ip)) return res.status(429).type('html').send(page({ next, error: 'Too many wrong passwords. Try again in 15 minutes.' }));
      const given = String((req.body && req.body.password) || '');
      if (crypto.timingSafeEqual(sha256(given), sha256(pw))) {
        fails.delete(req.ip);
        setSession(res, issue(), now() + maxMs);
        return res.redirect(next);
      }
      failed(req.ip);
      await new Promise((r) => setTimeout(r, 400)); // slows guessing
      res.status(401).type('html').send(page({ next, error: 'Wrong password.' }));
    });

    app.post('/logout', (req, res) => {
      noCache(res);
      res.set('Set-Cookie', `${COOKIE}=; Max-Age=0; ${cookieAttrs}`);
      res.json({ ok: true });
    });
  }

  function gate(req, res, next) {
    const s = session(req);
    if (s) {
      // Real use moves the last-use time on; background polls do not, so an idle open tab still signs out.
      if (idleMs > 0 && !req.get(POLL_HEADER) && now() - s.seen >= RENEW_MS) setSession(res, sign(s.exp, now()), s.exp);
      return next();
    }
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Sign in required' });
    if (req.method === 'GET') return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
    res.status(401).type('text').send('Sign in required');
  }

  return { routes, gate, signedIn };
}

module.exports = { createAuth, safeNext, MIN_LENGTH, COOKIE, POLL_HEADER };
