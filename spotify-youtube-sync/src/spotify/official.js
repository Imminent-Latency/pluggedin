// Official route: Spotify Web API with your own developer app, Authorization Code + PKCE.
import { randomBytes, createHash } from 'node:crypto';
import { fetchJson, base64url, HttpError, sleep } from '../util.js';
import { trackFromPlaylistItem, normalizeTrack } from './normalize.js';

const pending = new Map(); // state -> { verifier, at }

const isSpotifyQuota = (status, body) => status === 429 && body?.reason === 'QUOTA_EXCEEDED';

export class SpotifyOfficial {
  constructor(config, store) {
    this.cfg = config.spotify;
    this.store = store;
  }

  get configured() { return Boolean(this.cfg.clientId); }
  get connected() { return Boolean(this.store.tokens.spotify?.refresh_token); }

  /** Builds the authorize URL and remembers the PKCE verifier for the callback. */
  authorizeUrl() {
    if (!this.configured) throw new Error('SPOTIFY_CLIENT_ID is not set in .env');
    const verifier = base64url(randomBytes(64));
    const challenge = base64url(createHash('sha256').update(verifier).digest());
    const state = base64url(randomBytes(16));
    pending.set(state, { verifier, at: Date.now() });
    const q = new URLSearchParams({
      client_id: this.cfg.clientId,
      response_type: 'code',
      redirect_uri: this.cfg.redirectUri,
      code_challenge_method: 'S256',
      code_challenge: challenge,
      state,
      scope: this.cfg.scopes.join(' '),
    });
    return `${this.cfg.accountsBase}/authorize?${q}`;
  }

  async handleCallback(params) {
    if (params.get('error')) throw new Error(`Spotify login was cancelled or refused: ${params.get('error')}`);
    const state = params.get('state');
    const entry = pending.get(state);
    pending.delete(state);
    if (!entry || Date.now() - entry.at > 10 * 60_000) throw new Error('Login link expired or did not start here. Try "Connect Spotify" again.');
    const tok = await this.#token({
      grant_type: 'authorization_code',
      code: params.get('code'),
      redirect_uri: this.cfg.redirectUri,
      client_id: this.cfg.clientId,
      code_verifier: entry.verifier,
    });
    this.#saveToken(tok);
    const me = await this.api('/me');
    this.store.tokens.spotify.user = { id: me.id, name: me.display_name || me.id, product: me.product };
    this.store.saveTokens();
    return this.store.tokens.spotify.user;
  }

  disconnect() {
    delete this.store.tokens.spotify;
    this.store.saveTokens();
  }

  async #token(form) {
    return fetchJson(`${this.cfg.accountsBase}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form).toString(),
      retries: 2,
    });
  }

  #saveToken(tok) {
    const prev = this.store.tokens.spotify || {};
    this.store.tokens.spotify = {
      ...prev,
      access_token: tok.access_token,
      // Spotify may rotate the refresh token; keep the newest one we were given.
      refresh_token: tok.refresh_token || prev.refresh_token,
      expires_at: Date.now() + (tok.expires_in ?? 3600) * 1000,
      scope: tok.scope ?? prev.scope,
    };
    this.store.saveTokens();
  }

  async accessToken() {
    const t = this.store.tokens.spotify;
    if (!t?.refresh_token) throw new Error('Spotify is not connected. Open the app and click "Connect Spotify".');
    if (t.access_token && t.expires_at - Date.now() > 60_000) return t.access_token;
    const tok = await this.#token({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: this.cfg.clientId });
    this.#saveToken(tok);
    return tok.access_token;
  }

  async api(path, { retryAuth = true } = {}) {
    const url = path.startsWith('http') ? path : `${this.cfg.apiBase}${path}`;
    try {
      return await fetchJson(url, { headers: { Authorization: `Bearer ${await this.accessToken()}` }, isQuotaError: isSpotifyQuota });
    } catch (e) {
      if (e instanceof HttpError && e.status === 401 && retryAuth) {
        this.store.tokens.spotify.expires_at = 0; // force refresh once
        return this.api(path, { retryAuth: false });
      }
      throw e;
    }
  }

  /** Pages through a list endpoint. Falls back to smaller page sizes if Spotify rejects the limit. */
  async *pages(path, { limits = [50, 20, 10] } = {}) {
    let limitIdx = 0;
    let offset = 0;
    for (;;) {
      const sep = path.includes('?') ? '&' : '?';
      let page;
      try {
        page = await this.api(`${path}${sep}limit=${limits[limitIdx]}&offset=${offset}`);
      } catch (e) {
        if (e instanceof HttpError && e.status === 400 && limitIdx < limits.length - 1) { limitIdx++; continue; }
        throw e;
      }
      const items = page?.items ?? [];
      yield items;
      offset += items.length;
      if (!page?.next || items.length === 0) return;
      await sleep(100);
    }
  }

  async listPlaylists() {
    const out = [];
    for await (const items of this.pages('/me/playlists')) {
      for (const p of items) {
        if (!p?.id) continue;
        out.push({
          id: p.id,
          name: p.name,
          owner: p.owner?.display_name || p.owner?.id || '',
          ownerId: p.owner?.id || '',
          total: p.items?.total ?? p.tracks?.total ?? null,
          snapshotId: p.snapshot_id || null,
        });
      }
    }
    // A pseudo-playlist for Liked Songs.
    out.unshift({ id: 'liked', name: 'Liked Songs', owner: 'you', ownerId: '', total: null, snapshotId: null });
    return out;
  }

  /** Returns { name, owner, snapshotId, tracks[], skipped } for one playlist (or 'liked'). */
  async getPlaylist(id) {
    if (id === 'liked') {
      const tracks = [];
      for await (const items of this.pages('/me/tracks')) for (const it of items) { const t = normalizeTrack(it.track); if (t) tracks.push(t); }
      return { name: 'Liked Songs', owner: 'you', snapshotId: null, tracks, skipped: 0 };
    }
    const meta = await this.api(`/playlists/${encodeURIComponent(id)}?fields=name,owner(id,display_name),snapshot_id`);
    const tracks = [];
    let skipped = 0;
    // 2026 API: /items. Older apps: /tracks. Try the new one first.
    let path = `/playlists/${encodeURIComponent(id)}/items?additional_types=track`;
    try {
      for await (const items of this.pages(path)) for (const it of items) { const t = trackFromPlaylistItem(it); if (t) tracks.push(t); else skipped++; }
    } catch (e) {
      if (!(e instanceof HttpError && e.status === 404) || tracks.length) throw e;
      path = `/playlists/${encodeURIComponent(id)}/tracks`;
      for await (const items of this.pages(path)) for (const it of items) { const t = trackFromPlaylistItem(it); if (t) tracks.push(t); else skipped++; }
    }
    return { name: meta.name, owner: meta.owner?.display_name || meta.owner?.id || '', snapshotId: meta.snapshot_id || null, tracks, skipped };
  }
}
