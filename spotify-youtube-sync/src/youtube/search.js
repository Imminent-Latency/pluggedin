// YouTube search providers. Each returns candidates shaped as
// { videoId, title, channel, artists[], album, durationSec, isSong, source }.
import { fetchJson, HttpError, pacificDate } from '../util.js';
import { buildQuery } from '../match.js';

export class QuotaError extends Error {}

const CACHE_DAYS = 30; // YouTube API policy: refresh or delete stored API data within 30 days

export function createSearch(config, store, google) {
  const p = config.youtube.searchProvider;
  if (p === 'ytmusic') return new YtMusicSearch(store);
  if (p === 'dataapi') return new DataApiSearch(config, store, google);
  if (p === 'mock') return new MockSearch(config);
  return null;
}

export function searchProviderProblem(config, google) {
  const p = config.youtube.searchProvider;
  if (!p) return 'Choose a YouTube search provider: set YT_SEARCH=dataapi (official, ~90 searches/day) or YT_SEARCH=ytmusic (unofficial, no quota) in .env. See README.';
  if (p === 'dataapi' && !config.youtube.apiKey && !google?.connected) return 'YT_SEARCH=dataapi needs YOUTUBE_API_KEY in .env, or connect your YouTube account first.';
  if (!['dataapi', 'ytmusic', 'mock'].includes(p)) return `Unknown YT_SEARCH value "${p}".`;
  return null;
}

function cacheGet(store, key) {
  const hit = store.state.searchCache[key];
  if (hit && Date.now() - hit.at < CACHE_DAYS * 86400_000) return hit.results;
  return null;
}
function cachePut(store, key, results) {
  store.state.searchCache[key] = { at: Date.now(), results };
  store.saveSoon();
}

export function pruneSearchCache(store) {
  for (const [k, v] of Object.entries(store.state.searchCache)) if (Date.now() - v.at >= CACHE_DAYS * 86400_000) delete store.state.searchCache[k];
}

export function quotaToday(store) {
  const today = pacificDate();
  if (store.state.quota.date !== today) store.state.quota = { date: today, searches: 0, units: 0 };
  return store.state.quota;
}

// ---------------------------------------------------------------------------
// Official: YouTube Data API v3. search.list is limited (about 100 calls/day by default),
// videos.list costs 1 unit per 50 IDs. Uses an API key, or your OAuth token if YouTube is connected.
class DataApiSearch {
  constructor(config, store, google) {
    this.cfg = config.youtube;
    this.store = store;
    this.google = google;
    this.name = 'dataapi';
  }

  async #get(path, params) {
    const q = new URLSearchParams(params);
    const headers = {};
    if (this.cfg.apiKey) q.set('key', this.cfg.apiKey);
    else headers.Authorization = `Bearer ${await this.google.accessToken()}`;
    return fetchJson(`${this.cfg.apiBase}${path}?${q}`, {
      headers,
      isQuotaError: (status, body) => status === 403 && /quota/i.test(JSON.stringify(body?.error?.errors ?? body?.error ?? '')),
    });
  }

  async search(track, { query } = {}) {
    const q = query || buildQuery(track);
    const key = `dataapi|${q}`;
    const cached = cacheGet(this.store, key);
    if (cached) return { candidates: cached, isrcCandidates: [], cached: true };

    const quota = quotaToday(this.store);
    if (quota.searches >= this.cfg.dailySearchCap) throw new QuotaError(`Daily search cap reached (${this.cfg.dailySearchCap}). Matching resumes after midnight Pacific, or switch providers.`);

    let res;
    try {
      res = await this.#get('/search', { part: 'snippet', type: 'video', maxResults: '10', q });
    } catch (e) {
      if (e instanceof HttpError && e.reason === 'QUOTA_EXCEEDED') throw new QuotaError('YouTube Data API quota exhausted for today.');
      throw e;
    }
    quota.searches++;
    quota.units += 100;
    const ids = (res.items || []).map((i) => i.id?.videoId).filter(Boolean);
    let details = {};
    if (ids.length) {
      const v = await this.#get('/videos', { part: 'contentDetails,snippet,status', id: ids.join(',') });
      quota.units += 1;
      for (const it of v.items || []) details[it.id] = it;
    }
    const candidates = ids.map((id) => {
      const d = details[id];
      const s = d?.snippet || res.items.find((i) => i.id.videoId === id)?.snippet || {};
      const channel = decode(s.channelTitle || '');
      return {
        videoId: id,
        title: decode(s.title || ''),
        channel,
        artists: [],
        album: '',
        durationSec: parseIsoDuration(d?.contentDetails?.duration),
        isSong: / - Topic$/.test(channel),
        source: 'dataapi',
        embeddable: d?.status?.embeddable,
      };
    });
    this.store.saveSoon();
    cachePut(this.store, key, candidates);
    return { candidates, isrcCandidates: [] };
  }
}

export function parseIsoDuration(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  if (!m) return null;
  const [, d = 0, h = 0, mi = 0, s = 0] = m.map((x) => Number(x || 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// ---------------------------------------------------------------------------
// Unofficial: YouTube Music search through youtubei.js. No API key and no quota, but it automates
// YouTube's internal API, which YouTube's Terms of Service don't allow. Search/metadata only;
// playback still uses the official embed. Can break whenever YouTube changes things.
class YtMusicSearch {
  constructor(store) {
    this.store = store;
    this.name = 'ytmusic';
    this.yt = null;
  }

  async #client() {
    if (this.yt) return this.yt;
    let mod;
    try { mod = await import('youtubei.js'); } catch {
      throw new Error('YT_SEARCH=ytmusic needs the youtubei.js package. Run "npm install".');
    }
    const Innertube = mod.Innertube || mod.default?.Innertube || mod.default;
    this.yt = await Innertube.create({ retrieve_player: false });
    return this.yt;
  }

  async #search(q, type) {
    const key = `ytmusic|${type}|${q}`;
    const cached = cacheGet(this.store, key);
    if (cached) return cached;
    const yt = await this.#client();
    const res = await yt.music.search(q, { type });
    const items = [];
    const shelves = res.contents || [];
    for (const shelf of shelves) for (const it of shelf.contents || []) items.push(it);
    const out = items.filter((it) => it?.id && (it.item_type === 'song' || it.item_type === 'video')).slice(0, 8).map((it) => ({
      videoId: it.id,
      title: it.title || it.name || '',
      channel: (it.artists?.[0]?.name || it.authors?.[0]?.name || it.author?.name || '') + (it.item_type === 'song' ? ' - Topic' : ''),
      artists: (it.artists || it.authors || []).map((a) => a.name).filter(Boolean),
      album: it.album?.name || '',
      durationSec: Number.isFinite(it.duration?.seconds) ? it.duration.seconds : null,
      isSong: it.item_type === 'song',
      source: `ytmusic-${it.item_type}`,
    }));
    cachePut(this.store, key, out);
    await new Promise((r) => setTimeout(r, 300)); // be gentle
    return out;
  }

  async search(track, { query } = {}) {
    const q = query || buildQuery(track);
    const isrcCandidates = !query && track.isrc ? await this.#search(track.isrc, 'song') : [];
    const songs = await this.#search(q, 'song');
    const videos = await this.#search(q, 'video');
    return { candidates: [...songs, ...videos.slice(0, 4)], isrcCandidates };
  }
}

// ---------------------------------------------------------------------------
// Test-only provider: reads canned results from a mock server (YOUTUBE_API_BASE/mock-search).
class MockSearch {
  constructor(config) { this.base = config.youtube.apiBase; this.name = 'mock'; }
  async search(track, { query } = {}) {
    const q = query || buildQuery(track);
    return fetchJson(`${this.base}/mock-search?q=${encodeURIComponent(q)}&isrc=${encodeURIComponent(track.isrc || '')}`);
  }
}
