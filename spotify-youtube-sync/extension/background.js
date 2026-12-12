// Background worker: keeps the captured session token in memory-only session storage, reads your
// playlists from api.spotify.com with it, and sends track lists to the local app on 127.0.0.1.
// The token is never written to disk and never sent anywhere except Spotify.
const api = globalThis.browser ?? globalThis.chrome;
const DEFAULTS = { serverUrl: 'http://127.0.0.1:8888', apiBase: 'https://api.spotify.com/v1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function settings() {
  return { ...DEFAULTS, ...(await api.storage.local.get(['serverUrl', 'apiBase'])) };
}
const session = {
  get: async (k) => (await api.storage.session.get(k))[k],
  set: (k, v) => api.storage.session.set({ [k]: v }),
};

const fromSpotifyTab = (sender) => sender?.tab?.url?.startsWith('https://open.spotify.com/');
const fromExtension = (sender) => sender?.id === api.runtime.id && String(sender.url || '').startsWith(api.runtime.getURL(''));

api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handle(msg, sender).then(sendResponse, (e) => sendResponse({ error: e.message }));
  return true;
});

async function handle(msg, sender) {
  if (msg.kind === 'token' && fromSpotifyTab(sender)) {
    await session.set('token', { value: msg.token, at: Date.now() });
    return { ok: true };
  }
  if (msg.kind === 'capture' && fromSpotifyTab(sender)) return mergeCapture(msg);
  if (!fromExtension(sender)) return { error: 'not allowed' };

  switch (msg.kind) {
    case 'status': return status();
    case 'listPlaylists': return listPlaylists();
    case 'sendPlaylists': return sendPlaylists(msg.playlists || []);
    case 'sendCaptured': return sendCaptured(msg.id);
    case 'clearCaptured': { const c = (await session.get('captures')) || {}; delete c[msg.id]; await session.set('captures', c); return { ok: true }; }
    case 'saveSettings': {
      const url = String(msg.serverUrl || '').trim().replace(/\/$/, '');
      if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) return { error: 'Use http://127.0.0.1:PORT' };
      await api.storage.local.set({ serverUrl: url });
      return { ok: true };
    }
    default: return { error: `unknown request ${msg.kind}` };
  }
}

async function mergeCapture({ playlistId, playlistName, tracks }) {
  if (!/^([A-Za-z0-9]{22}|liked)$/.test(playlistId)) return { ok: false };
  const captures = (await session.get('captures')) || {};
  const prev = captures[playlistId] || { name: '', tracks: [] };
  const known = new Set(prev.tracks.map((t) => t.uri));
  for (const t of tracks) if (t && /^spotify:track:[A-Za-z0-9]{22}$/.test(t.uri) && !known.has(t.uri)) { known.add(t.uri); prev.tracks.push(t); }
  prev.tracks = prev.tracks.slice(0, 10000);
  prev.name = playlistName || prev.name;
  prev.updatedAt = Date.now();
  captures[playlistId] = prev;
  await session.set('captures', captures);
  return { ok: true, count: prev.tracks.length };
}

async function status() {
  const { serverUrl } = await settings();
  const token = await session.get('token');
  const captures = (await session.get('captures')) || {};
  let server = null;
  try {
    const r = await fetch(`${serverUrl}/api/status`);
    server = r.ok ? await r.json() : { error: `HTTP ${r.status}` };
  } catch (e) { server = { error: 'not reachable' }; }
  return {
    serverUrl,
    server,
    token: token ? { ageMin: Math.round((Date.now() - token.at) / 60000) } : null,
    captures: Object.entries(captures).map(([id, c]) => ({ id, name: c.name || id, count: c.tracks.length, updatedAt: c.updatedAt })),
  };
}

async function spotifyGet(pathOrUrl) {
  const { apiBase } = await settings();
  const token = await session.get('token');
  if (!token) throw new Error('No Spotify session yet. Open or reload open.spotify.com in a tab, then try again.');
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${apiBase}${pathOrUrl}`;
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token.value}` } });
    if (r.ok) return r.json();
    if (r.status === 429 && attempt < 3) { await sleep(1000 * Math.min(Number(r.headers.get('retry-after')) || 2 ** attempt, 30)); continue; }
    if (r.status === 401) throw new Error('Spotify rejected the session token (expired?). Reload the open.spotify.com tab and retry.');
    const err = new Error(`Spotify returned ${r.status} for ${new URL(url).pathname}`);
    err.status = r.status;
    throw err;
  }
}

async function* pages(path) {
  let url = `${path}${path.includes('?') ? '&' : '?'}limit=50`;
  while (url) {
    const page = await spotifyGet(url);
    yield page.items || [];
    url = page.next || null;
    if (url) await sleep(200); // gentle pacing
  }
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');
function compact(t) {
  if (!t || (t.type && t.type !== 'track') || t.is_local || !/^spotify:track:/.test(t.uri || '')) return null;
  return {
    uri: t.uri,
    name: str(t.name),
    artists: (t.artists || []).map((a) => str(a?.name)).filter(Boolean),
    album: str(t.album?.name),
    durationMs: t.duration_ms || null,
    isrc: str(t.external_ids?.isrc) || null,
  };
}

async function listPlaylists() {
  const out = [{ id: 'liked', name: 'Liked Songs', owner: 'you', total: null }];
  for await (const items of pages('/me/playlists')) {
    for (const p of items) if (p?.id) out.push({ id: p.id, name: p.name, owner: p.owner?.display_name || p.owner?.id || '', total: p.items?.total ?? p.tracks?.total ?? null, snapshotId: p.snapshot_id || null });
  }
  return { playlists: out };
}

async function readPlaylist(p) {
  const tracks = [];
  if (p.id === 'liked') {
    for await (const items of pages('/me/tracks')) for (const it of items) { const t = compact(it.track); if (t) tracks.push(t); }
    return tracks;
  }
  try {
    for await (const items of pages(`/playlists/${p.id}/items`)) for (const it of items) { const t = compact(it.item ?? it.track); if (t) tracks.push(t); }
  } catch (e) {
    if (e.status !== 404 || tracks.length) throw e;
    for await (const items of pages(`/playlists/${p.id}/tracks`)) for (const it of items) { const t = compact(it.track); if (t) tracks.push(t); }
  }
  return tracks;
}

async function postToApp(payload) {
  const { serverUrl } = await settings();
  let r;
  try {
    r = await fetch(`${serverUrl}/api/ingest`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  } catch { throw new Error(`The local app isn't reachable at ${serverUrl}. Start it with "npm start".`); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Local app returned ${r.status}`);
  return data;
}

async function sendPlaylists(selected) {
  const playlists = [];
  for (const p of selected) {
    if (!/^([A-Za-z0-9]{22}|liked)$/.test(p.id)) continue;
    playlists.push({ id: p.id, name: p.name, owner: p.owner, snapshotId: p.snapshotId || null, tracks: await readPlaylist(p) });
  }
  return postToApp({ via: 'session-api', playlists });
}

async function sendCaptured(id) {
  const captures = (await session.get('captures')) || {};
  const c = captures[id];
  if (!c) throw new Error('Nothing captured for that playlist');
  return postToApp({ via: 'passive', playlists: [{ id, name: c.name || (id === 'liked' ? 'Liked Songs' : id), tracks: c.tracks }] });
}
