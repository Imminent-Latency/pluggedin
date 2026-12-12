// Turns the different shapes Spotify returns into one canonical track record:
//  - official Web API track objects (artists[].name, duration_ms, external_ids.isrc)
//  - web-player GraphQL objects seen by the extension (artists.items[].profile.name, duration.totalMilliseconds)
//  - the compact objects the extension sends after its own extraction

const TRACK_URI = /^spotify:track:([A-Za-z0-9]{22})$/;

export function normalizeTrack(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const uri = raw.uri || (raw.id && raw.type === 'track' ? `spotify:track:${raw.id}` : null);
  const m = typeof uri === 'string' && uri.match(TRACK_URI);
  if (!m) return null;
  if (raw.is_local) return null;

  const name = str(raw.name);
  if (!name) return null;

  return {
    id: m[1],
    uri,
    name,
    artists: artistsOf(raw),
    album: str(raw.album?.name) || str(raw.albumOfTrack?.name) || str(raw.album) || '',
    durationMs: durationOf(raw),
    isrc: (str(raw.external_ids?.isrc) || str(raw.isrc) || '').toUpperCase() || null,
    explicit: Boolean(raw.explicit ?? raw.contentRating?.label === 'EXPLICIT'),
  };
}

function artistsOf(raw) {
  const a = raw.artists;
  let names = [];
  if (Array.isArray(a)) names = a.map((x) => (typeof x === 'string' ? x : x?.name || x?.profile?.name));
  else if (a && Array.isArray(a.items)) names = a.items.map((x) => x?.profile?.name || x?.name);
  else if (Array.isArray(raw.firstArtist?.items)) names = raw.firstArtist.items.map((x) => x?.profile?.name);
  return names.map(str).filter(Boolean);
}

function durationOf(raw) {
  const candidates = [raw.duration_ms, raw.durationMs, raw.duration?.totalMilliseconds, raw.trackDuration?.totalMilliseconds];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  return null;
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');

/** Official API playlist item -> track (handles the 2026 `item` field and the older `track` field). */
export function trackFromPlaylistItem(item) {
  const t = item?.item ?? item?.track ?? null;
  if (!t || (t.type && t.type !== 'track')) return null;
  return normalizeTrack(t);
}
