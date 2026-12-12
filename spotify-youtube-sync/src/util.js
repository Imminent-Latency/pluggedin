export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class HttpError extends Error {
  constructor(message, { status, body, reason } = {}) {
    super(message);
    this.status = status;
    this.body = body;
    this.reason = reason;
  }
}

/**
 * fetch + JSON with polite retry on 429/5xx. Never retries a quota error.
 * isQuotaError(status, body) lets callers say what "out of quota" looks like for an API.
 */
export async function fetchJson(url, { method = 'GET', headers = {}, body, retries = 4, isQuotaError } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { method, headers, body });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (res.ok) return data;

    const quota = isQuotaError?.(res.status, data);
    if (quota) throw new HttpError(`Quota exhausted (${res.status}) for ${short(url)}`, { status: res.status, body: data, reason: 'QUOTA_EXCEEDED' });

    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < retries) {
      const ra = Number(res.headers.get('retry-after'));
      const wait = Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1000 * 2 ** attempt;
      await sleep(Math.min(wait, 60_000));
      continue;
    }
    const msg = (data && (data.error?.message || data.error_description || data.error)) || res.statusText;
    throw new HttpError(`${method} ${short(url)} failed: ${res.status} ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`, { status: res.status, body: data });
  }
}

const short = (url) => String(url).replace(/[?].*$/, '');

export function base64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Parses YouTube video IDs out of URLs or bare IDs. */
export function parseYouTubeId(input) {
  const s = String(input || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1, 12) || null;
    if (/(^|\.)youtube\.com$/.test(u.hostname)) {
      if (u.searchParams.get('v')) return u.searchParams.get('v').slice(0, 11);
      const m = u.pathname.match(/\/(shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[2];
    }
  } catch { /* not a URL */ }
  return null;
}

/** "YYYY-MM-DD" in US Pacific time, which is when YouTube API quotas reset. */
export function pacificDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(d);
}
