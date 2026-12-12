// Orchestration: import playlists (either route), match tracks, record picks, push to YouTube, export.
import { normalizeTrack } from './spotify/normalize.js';
import { classify } from './match.js';
import { QuotaError } from './youtube/search.js';
import { HttpError } from './util.js';

const slim = (c) => c && ({
  videoId: c.videoId, title: c.title, channel: c.channel, durationSec: c.durationSec ?? null,
  isSong: Boolean(c.isSong), score: c.score ?? null, eligible: c.eligible ?? null, detail: c.detail ?? null, source: c.source ?? null,
});

export class Sync {
  constructor({ store, spotify, search, youtube }) {
    Object.assign(this, { store, spotify, search, youtube });
  }

  get s() { return this.store.state; }

  // ---------- import ----------
  #upsertPlaylist(id, { name, owner, snapshotId, tracks, source }) {
    for (const t of tracks) this.s.tracks[t.id] = { ...this.s.tracks[t.id], ...t, isrc: t.isrc || this.s.tracks[t.id]?.isrc || null };
    const prev = this.s.playlists[id] || {};
    const seen = new Set();
    const trackIds = tracks.map((t) => t.id).filter((x) => !seen.has(x) && seen.add(x));
    this.s.playlists[id] = {
      ...prev,
      id,
      name: name || prev.name || id,
      owner: owner ?? prev.owner ?? '',
      snapshotId: snapshotId ?? null,
      trackIds,
      source,
      importedAt: new Date().toISOString(),
      youtube: prev.youtube || {},
    };
    this.store.save();
    return this.s.playlists[id];
  }

  async importOfficial(id) {
    const p = await this.spotify.getPlaylist(id);
    const rec = this.#upsertPlaylist(id, { ...p, source: 'official' });
    return { playlist: rec, skipped: p.skipped };
  }

  /** True if the official playlist changed since the last import (or was never imported). */
  async officialChanged(id) {
    const rec = this.s.playlists[id];
    if (!rec || id === 'liked' || !rec.snapshotId) return true;
    const meta = await this.spotify.api(`/playlists/${encodeURIComponent(id)}?fields=snapshot_id`);
    return meta.snapshot_id !== rec.snapshotId;
  }

  /** Data from the browser extension (unofficial route). */
  ingestSession(payload) {
    const results = [];
    for (const pl of payload?.playlists || []) {
      if (!pl?.id || !/^[A-Za-z0-9]+$/.test(pl.id)) continue;
      const tracks = (pl.tracks || []).map(normalizeTrack).filter(Boolean);
      if (!tracks.length) { results.push({ id: pl.id, name: pl.name, tracks: 0 }); continue; }
      const rec = this.#upsertPlaylist(pl.id, { name: pl.name, owner: pl.owner, snapshotId: pl.snapshotId ?? null, tracks, source: `session:${payload.via || 'unknown'}` });
      results.push({ id: rec.id, name: rec.name, tracks: rec.trackIds.length });
    }
    this.s.session = { lastIngestAt: new Date().toISOString(), via: payload?.via, playlists: results.length };
    this.store.save();
    return results;
  }

  // ---------- matching ----------
  /** Applies a remembered pick (by track ID, then by ISRC). Returns true if one applied. */
  #applyRemembered(trackId) {
    const t = this.s.tracks[trackId];
    const m = this.s.matches[trackId];
    if (m && (m.status === 'picked' || m.status === 'skipped')) return true;
    const byIsrc = t?.isrc && this.s.picksByIsrc[t.isrc];
    if (byIsrc) {
      this.s.matches[trackId] = { ...byIsrc, status: byIsrc.videoId ? 'picked' : 'skipped', method: 'remembered-isrc', at: new Date().toISOString() };
      return true;
    }
    return false;
  }

  async matchTrack(trackId, { query } = {}) {
    const track = this.s.tracks[trackId];
    if (!track) throw new Error(`Unknown track ${trackId}`);
    const { candidates, isrcCandidates } = await this.search.search(track, { query });
    const r = classify(track, candidates, { isrcCandidates });
    const prev = this.s.matches[trackId];
    this.s.matches[trackId] = {
      status: r.status === 'none' ? 'review' : r.status,
      method: r.method,
      videoId: r.best?.videoId ?? null,
      title: r.best?.title ?? null,
      channel: r.best?.channel ?? null,
      durationSec: r.best?.durationSec ?? null,
      score: r.best?.score ?? null,
      candidates: r.candidates.map(slim),
      query: query || null,
      provider: this.search.name,
      at: new Date().toISOString(),
      ...(prev?.youtubeHistory ? { youtubeHistory: prev.youtubeHistory } : {}),
    };
    this.store.saveSoon();
    return this.s.matches[trackId];
  }

  /** Matches every track in a playlist that doesn't have a settled match yet. */
  async matchPlaylist(id, { force = false, onProgress = () => {} } = {}) {
    const pl = this.s.playlists[id];
    if (!pl) throw new Error(`Playlist ${id} has not been imported`);
    if (!this.search) throw new Error('No YouTube search provider configured');
    const todo = pl.trackIds.filter((tid) => {
      if (this.#applyRemembered(tid)) return false;
      const m = this.s.matches[tid];
      if (!m) return true;
      if (force && m.status !== 'picked' && m.status !== 'skipped') return true;
      return false;
    });
    let done = 0;
    const stats = { searched: 0, auto: 0, review: 0, errors: 0 };
    onProgress({ done, total: todo.length, stats });
    for (const tid of todo) {
      try {
        const m = await this.matchTrack(tid);
        stats.searched++;
        stats[m.status === 'auto' ? 'auto' : 'review']++;
      } catch (e) {
        if (e instanceof QuotaError) { this.store.save(); return { paused: true, reason: e.message, ...stats, remaining: todo.length - done }; }
        stats.errors++;
        stats.lastError = e.message;
        if (stats.errors >= 5 && stats.searched === 0) { this.store.save(); throw e; }
      }
      done++;
      onProgress({ done, total: todo.length, stats });
    }
    this.store.save();
    return { paused: false, ...stats, remaining: 0 };
  }

  pick(trackId, { videoId, title = null, channel = null, durationSec = null }) {
    const t = this.s.tracks[trackId];
    if (!t) throw new Error(`Unknown track ${trackId}`);
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || '')) throw new Error('That is not a YouTube video ID or URL');
    const prev = this.s.matches[trackId] || {};
    const fromCandidates = (prev.candidates || []).find((c) => c.videoId === videoId) || {};
    const rec = {
      ...prev,
      status: 'picked',
      method: 'user',
      videoId,
      title: title ?? fromCandidates.title ?? null,
      channel: channel ?? fromCandidates.channel ?? null,
      durationSec: durationSec ?? fromCandidates.durationSec ?? null,
      score: fromCandidates.score ?? null,
      at: new Date().toISOString(),
    };
    this.s.matches[trackId] = rec;
    if (t.isrc) this.s.picksByIsrc[t.isrc] = { videoId, title: rec.title, channel: rec.channel, durationSec: rec.durationSec };
    this.store.save();
    return rec;
  }

  /** "There is no good YouTube version" — remembered so it isn't asked again. */
  skip(trackId) {
    const t = this.s.tracks[trackId];
    const prev = this.s.matches[trackId] || {};
    this.s.matches[trackId] = { ...prev, status: 'skipped', method: 'user', videoId: null, at: new Date().toISOString() };
    if (t?.isrc) this.s.picksByIsrc[t.isrc] = { videoId: null };
    this.store.save();
  }

  /** Forget a pick/skip so the track goes back through matching. */
  unpick(trackId) {
    const t = this.s.tracks[trackId];
    const prev = this.s.matches[trackId];
    if (t?.isrc) delete this.s.picksByIsrc[t.isrc];
    if (prev) this.s.matches[trackId] = { ...prev, status: 'review', videoId: null, method: 'reset' };
    this.store.save();
  }

  summary(id) {
    const pl = this.s.playlists[id];
    const c = { total: pl.trackIds.length, auto: 0, picked: 0, review: 0, skipped: 0, unmatched: 0 };
    for (const tid of pl.trackIds) {
      const st = this.s.matches[tid]?.status;
      if (st && st in c) c[st]++; else c.unmatched++;
    }
    return c;
  }

  desiredVideoIds(id) {
    const pl = this.s.playlists[id];
    const seen = new Set();
    const out = [];
    for (const tid of pl.trackIds) {
      const m = this.s.matches[tid];
      if ((m?.status === 'auto' || m?.status === 'picked') && m.videoId && !seen.has(m.videoId)) { seen.add(m.videoId); out.push(m.videoId); }
    }
    return out;
  }

  // ---------- push to YouTube ----------
  async pushPlaylist(id, { onProgress = () => {} } = {}) {
    const pl = this.s.playlists[id];
    if (!pl) throw new Error(`Playlist ${id} has not been imported`);
    if (!this.youtube?.connected) throw new Error('Connect your YouTube account first');
    const yt = (pl.youtube ||= {});
    yt.added ||= {};
    const desired = this.desiredVideoIds(id);
    const desiredSet = new Set(desired);
    let existing;
    try {
      if (!yt.playlistId) throw Object.assign(new Error('none'), { create: true });
      existing = await this.youtube.listPlaylistItems(yt.playlistId);
    } catch (e) {
      if (!(e.create || (e instanceof HttpError && e.status === 404))) {
        if (e instanceof QuotaError) return { paused: true, reason: e.message, added: 0, removed: 0 };
        throw e;
      }
      const created = await this.youtube.createPlaylist(`${pl.name} (from Spotify)`, `One-way copy of the Spotify playlist "${pl.name}". Managed by spotify-youtube-sync; manual additions are kept.`);
      yt.playlistId = created.id;
      yt.added = {};
      existing = [];
      this.store.save();
    }
    const have = new Set(existing.map((x) => x.videoId));
    const toAdd = desired.filter((v) => !have.has(v));
    const existingIds = new Set(existing.map((x) => x.id));
    const toRemove = Object.entries(yt.added).filter(([vid, itemId]) => !desiredSet.has(vid) && existingIds.has(itemId));
    const total = toAdd.length + toRemove.length;
    let done = 0;
    let added = 0;
    let removed = 0;
    onProgress({ done, total });
    try {
      for (const vid of toAdd) {
        try {
          const item = await this.youtube.addItem(yt.playlistId, vid);
          yt.added[vid] = item.id;
          added++;
        } catch (e) {
          if (e instanceof QuotaError) throw e;
          (yt.failed ||= {})[vid] = e.message; // e.g. deleted or private video
        }
        done++;
        onProgress({ done, total });
      }
      for (const [vid, itemId] of toRemove) {
        await this.youtube.removeItem(itemId);
        delete yt.added[vid];
        removed++;
        done++;
        onProgress({ done, total });
      }
    } catch (e) {
      if (!(e instanceof QuotaError)) throw e;
      yt.lastPushAt = new Date().toISOString();
      this.store.save();
      return { paused: true, reason: e.message, added, removed, playlistId: yt.playlistId };
    }
    yt.lastPushAt = new Date().toISOString();
    this.store.save();
    return { paused: false, added, removed, playlistId: yt.playlistId };
  }

  // ---------- export ----------
  exportPlaylist(id) {
    const pl = this.s.playlists[id];
    return {
      format: 'spotify-youtube-sync/v1',
      exportedAt: new Date().toISOString(),
      playlist: { spotifyId: id, name: pl.name, owner: pl.owner, source: pl.source, youtubePlaylistId: pl.youtube?.playlistId || null },
      tracks: pl.trackIds.map((tid) => {
        const t = this.s.tracks[tid];
        const m = this.s.matches[tid];
        const ok = (m?.status === 'auto' || m?.status === 'picked') && m.videoId;
        return {
          spotify: { id: t.id, uri: t.uri, isrc: t.isrc, name: t.name, artists: t.artists, album: t.album, durationMs: t.durationMs },
          youtube: ok ? { videoId: m.videoId, title: m.title, channel: m.channel, durationSec: m.durationSec } : null,
          match: { status: m?.status || 'unmatched', method: m?.method || null, score: m?.score ?? null },
        };
      }),
    };
  }
}
