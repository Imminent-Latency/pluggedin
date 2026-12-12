// Your YouTube account (Google OAuth, installed-app loopback flow with PKCE) and playlist writes.
// Quota costs (Data API v3): playlists.insert 50, playlistItems.insert 50, playlistItems.delete 50, list 1.
import { randomBytes, createHash } from 'node:crypto';
import { fetchJson, base64url, HttpError } from '../util.js';
import { quotaToday, QuotaError } from './search.js';

const pending = new Map();
const SCOPE = 'https://www.googleapis.com/auth/youtube';
const isYtQuota = (status, body) => status === 403 && /quota/i.test(JSON.stringify(body?.error?.errors ?? body?.error ?? ''));

export class YouTubeAccount {
  constructor(config, store) {
    this.cfg = config.youtube;
    this.store = store;
  }

  get configured() { return Boolean(this.cfg.googleClientId && this.cfg.googleClientSecret); }
  get connected() { return Boolean(this.store.tokens.google?.refresh_token); }

  authorizeUrl() {
    if (!this.configured) throw new Error('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set in .env');
    const verifier = base64url(randomBytes(64));
    const state = base64url(randomBytes(16));
    pending.set(state, { verifier, at: Date.now() });
    const q = new URLSearchParams({
      client_id: this.cfg.googleClientId,
      redirect_uri: this.cfg.googleRedirectUri,
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
      code_challenge: base64url(createHash('sha256').update(verifier).digest()),
      code_challenge_method: 'S256',
    });
    return `${this.cfg.googleAuthBase}?${q}`;
  }

  async handleCallback(params) {
    if (params.get('error')) throw new Error(`Google login was cancelled or refused: ${params.get('error')}`);
    const entry = pending.get(params.get('state'));
    pending.delete(params.get('state'));
    if (!entry || Date.now() - entry.at > 10 * 60_000) throw new Error('Login link expired or did not start here. Try "Connect YouTube" again.');
    const tok = await this.#token({
      grant_type: 'authorization_code',
      code: params.get('code'),
      redirect_uri: this.cfg.googleRedirectUri,
      client_id: this.cfg.googleClientId,
      client_secret: this.cfg.googleClientSecret,
      code_verifier: entry.verifier,
    });
    this.#save(tok);
    const ch = await this.#api('GET', '/channels', { part: 'snippet', mine: 'true' }, null, 1);
    this.store.tokens.google.channel = ch.items?.[0]?.snippet?.title || '(no channel)';
    this.store.saveTokens();
    return this.store.tokens.google.channel;
  }

  disconnect() {
    delete this.store.tokens.google;
    this.store.saveTokens();
  }

  #token(form) {
    return fetchJson(this.cfg.googleTokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form).toString(),
      retries: 2,
    });
  }

  #save(tok) {
    const prev = this.store.tokens.google || {};
    this.store.tokens.google = {
      ...prev,
      access_token: tok.access_token,
      refresh_token: tok.refresh_token || prev.refresh_token,
      expires_at: Date.now() + (tok.expires_in ?? 3600) * 1000,
    };
    this.store.saveTokens();
  }

  async accessToken() {
    const t = this.store.tokens.google;
    if (!t?.refresh_token) throw new Error('YouTube is not connected. Click "Connect YouTube".');
    if (t.access_token && t.expires_at - Date.now() > 60_000) return t.access_token;
    try {
      const tok = await this.#token({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: this.cfg.googleClientId, client_secret: this.cfg.googleClientSecret });
      this.#save(tok);
      return tok.access_token;
    } catch (e) {
      if (e instanceof HttpError && e.body?.error === 'invalid_grant') {
        throw new Error('Google refused the saved login (refresh token expired or revoked). Apps in "Testing" mode get 7-day tokens: click "Connect YouTube" again. See README.');
      }
      throw e;
    }
  }

  async #api(method, path, params, body, units) {
    const quota = quotaToday(this.store);
    if (quota.units + units > this.cfg.dailyUnitBudget) throw new QuotaError(`Daily YouTube unit budget reached (${quota.units}/${this.cfg.dailyUnitBudget}). The rest syncs on the next run after midnight Pacific.`);
    try {
      const res = await fetchJson(`${this.cfg.apiBase}${path}?${new URLSearchParams(params)}`, {
        method,
        headers: { Authorization: `Bearer ${await this.accessToken()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        isQuotaError: isYtQuota,
      });
      quota.units += units;
      this.store.saveSoon();
      return res;
    } catch (e) {
      if (e instanceof HttpError && e.reason === 'QUOTA_EXCEEDED') throw new QuotaError('YouTube Data API quota exhausted for today.');
      throw e;
    }
  }

  createPlaylist(title, description) {
    return this.#api('POST', '/playlists', { part: 'snippet,status' }, {
      snippet: { title, description },
      status: { privacyStatus: this.cfg.playlistPrivacy },
    }, 50);
  }

  async listPlaylistItems(playlistId) {
    const out = [];
    let pageToken = '';
    do {
      const res = await this.#api('GET', '/playlistItems', { part: 'snippet', playlistId, maxResults: '50', ...(pageToken ? { pageToken } : {}) }, null, 1);
      for (const it of res.items || []) out.push({ id: it.id, videoId: it.snippet?.resourceId?.videoId });
      pageToken = res.nextPageToken || '';
    } while (pageToken);
    return out;
  }

  addItem(playlistId, videoId) {
    return this.#api('POST', '/playlistItems', { part: 'snippet' }, { snippet: { playlistId, resourceId: { kind: 'youtube#video', videoId } } }, 50);
  }

  removeItem(itemId) {
    return this.#api('DELETE', '/playlistItems', { id: itemId }, null, 50);
  }
}
