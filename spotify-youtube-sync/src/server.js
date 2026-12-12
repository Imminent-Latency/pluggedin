// Local web UI + API. Listens on 127.0.0.1 only.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { ROOT } from './config.js';
import { parseYouTubeId } from './util.js';
import { dashboard, playlistPage, trackRow, messagePage } from './ui/render.js';
import { searchProviderProblem } from './youtube/search.js';

const STATIC = { 'app.js': 'text/javascript', 'style.css': 'text/css' };
const MAX_BODY = 20 * 1024 * 1024;

export function startServer({ cfg, store, spotify, youtube, search, sync }) {
  const jobs = new Map();
  const running = new Map(); // playlistId -> jobId

  function startJob(playlistId, label, fn) {
    if (running.has(playlistId)) return jobs.get(running.get(playlistId));
    const job = { id: randomBytes(6).toString('hex'), playlistId, label, status: 'running', done: 0, total: 0, message: '', result: null };
    jobs.set(job.id, job);
    running.set(playlistId, job.id);
    Promise.resolve()
      .then(() => fn((p) => { job.done = p.done; job.total = p.total; if (p.stats) job.stats = p.stats; }))
      .then((result) => {
        job.result = result;
        job.status = result?.paused ? 'paused' : 'done';
        job.message = result?.paused ? result.reason : describe(label, result);
      })
      .catch((e) => { job.status = 'error'; job.message = e.message; })
      .finally(() => running.delete(playlistId));
    return job;
  }

  const allowedHosts = new Set([`127.0.0.1:${cfg.port}`, `localhost:${cfg.port}`]);
  const ownOrigins = new Set([`http://127.0.0.1:${cfg.port}`, `http://localhost:${cfg.port}`]);
  const isExtensionOrigin = (o) => /^(chrome|moz)-extension:\/\//.test(o || '');

  const server = createServer(async (req, res) => {
    try {
      // Refuse requests addressed to other host names (DNS-rebinding protection).
      if (!allowedHosts.has(req.headers.host)) return send(res, 421, 'text/plain', 'Wrong host');
      const url = new URL(req.url, cfg.baseUrl);
      const origin = req.headers.origin;
      if (isExtensionOrigin(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
        if (req.method === 'OPTIONS') return send(res, 204, 'text/plain', '');
      }
      if (req.method !== 'GET') {
        // Only this page and the extension may change things (CSRF protection).
        if (origin && !ownOrigins.has(origin) && !isExtensionOrigin(origin)) return send(res, 403, 'text/plain', 'Forbidden origin');
        if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'text/plain', 'Send JSON');
      }
      await route(req, res, url);
    } catch (e) {
      if (req.method === 'GET' && !req.url.startsWith('/api/')) html(res, messagePage('Something went wrong', e.message, false), 500);
      else json(res, 500, { error: e.message });
    }
  });

  async function route(req, res, url) {
    const p = url.pathname;
    const m = (re) => p.match(re);
    let mm;

    if (req.method === 'GET') {
      if (p === '/') return html(res, dashboard({ cfg, store, spotify, youtube, sync, searchProblem: searchProviderProblem(cfg, youtube) }));
      if ((mm = m(/^\/static\/([\w.]+)$/)) && STATIC[mm[1]]) return send(res, 200, STATIC[mm[1]], readFileSync(join(ROOT, 'src/ui', mm[1])));
      if (p === '/auth/spotify') return redirect(res, spotify.authorizeUrl());
      if (p === new URL(cfg.spotify.redirectUri).pathname) {
        try {
          const user = await spotify.handleCallback(url.searchParams);
          return html(res, messagePage('Spotify connected', `Signed in as ${user.name}${user.product && user.product !== 'premium' ? `. Note: your plan is "${user.product}"; Spotify requires the app owner to have Premium for Personal-tier apps.` : '.'}`));
        } catch (e) { return html(res, messagePage('Spotify login failed', e.message, false), 400); }
      }
      if (p === '/auth/google') return redirect(res, youtube.authorizeUrl());
      if (p === new URL(cfg.youtube.googleRedirectUri).pathname) {
        try {
          const ch = await youtube.handleCallback(url.searchParams);
          return html(res, messagePage('YouTube connected', `Connected to channel "${ch}".`));
        } catch (e) { return html(res, messagePage('YouTube login failed', e.message, false), 400); }
      }
      if ((mm = m(/^\/playlist\/([A-Za-z0-9]+)$/))) {
        const pl = store.state.playlists[mm[1]];
        if (!pl) return html(res, messagePage('Not found', 'That playlist has not been imported.', false), 404);
        return html(res, playlistPage({ pl, store, sync, view: url.searchParams.get('view'), canPush: youtube.connected, searchProblem: searchProviderProblem(cfg, youtube) }));
      }
      if ((mm = m(/^\/fragment\/track\/([A-Za-z0-9]{22})$/))) {
        const pl = store.state.playlists[url.searchParams.get('playlist')];
        const idx = pl ? pl.trackIds.indexOf(mm[1]) : 0;
        return html(res, trackRow(store.state, mm[1], Math.max(0, idx), url.searchParams.get('open') === '1'));
      }
      if (p === '/api/status') return json(res, 200, { ok: true, app: 'spotify-youtube-sync', session: store.state.session });
      if ((mm = m(/^\/api\/jobs\/(\w+)$/))) return json(res, jobs.has(mm[1]) ? 200 : 404, jobs.get(mm[1]) || { error: 'no such job' });
      if ((mm = m(/^\/api\/playlists\/([A-Za-z0-9]+)\/export$/))) {
        if (!store.state.playlists[mm[1]]) return json(res, 404, { error: 'not imported' });
        const data = sync.exportPlaylist(mm[1]);
        res.setHeader('Content-Disposition', `attachment; filename="${mm[1]}.youtube-match.json"`);
        return json(res, 200, data);
      }
      return html(res, messagePage('Not found', p, false), 404);
    }

    const body = await readJson(req);
    if (p === '/api/spotify/playlists') {
      store.state.officialPlaylists = await spotify.listPlaylists();
      store.save();
      return json(res, 200, { count: store.state.officialPlaylists.length });
    }
    if (p === '/api/spotify/disconnect') { spotify.disconnect(); return json(res, 200, { ok: true }); }
    if (p === '/api/google/disconnect') { youtube.disconnect(); return json(res, 200, { ok: true }); }
    if (p === '/api/ingest') return json(res, 200, { imported: sync.ingestSession(body) });

    if ((mm = m(/^\/api\/playlists\/([A-Za-z0-9]+)\/(import-official|match|push)$/))) {
      const [, id, action] = mm;
      let job;
      if (action === 'import-official') job = startJob(id, 'import', () => sync.importOfficial(id));
      if (action === 'match') {
        const problem = searchProviderProblem(cfg, youtube);
        if (problem) return json(res, 400, { error: problem });
        job = startJob(id, 'match', (onProgress) => sync.matchPlaylist(id, { force: Boolean(body?.force), onProgress }));
      }
      if (action === 'push') job = startJob(id, 'push', (onProgress) => sync.pushPlaylist(id, { onProgress }));
      return json(res, 202, job);
    }

    if ((mm = m(/^\/api\/tracks\/([A-Za-z0-9]{22})\/(pick|skip|unpick|research)$/))) {
      const [, tid, action] = mm;
      if (action === 'pick') {
        const videoId = parseYouTubeId(body?.videoId || body?.url);
        if (!videoId) return json(res, 400, { error: 'That is not a YouTube link or video ID' });
        return json(res, 200, sync.pick(tid, { videoId }));
      }
      if (action === 'skip') { sync.skip(tid); return json(res, 200, { ok: true }); }
      if (action === 'unpick') { sync.unpick(tid); return json(res, 200, { ok: true }); }
      if (action === 'research') {
        const problem = searchProviderProblem(cfg, youtube);
        if (problem) return json(res, 400, { error: problem });
        const query = String(body?.query || '').slice(0, 200).trim();
        if (!query) return json(res, 400, { error: 'Type something to search for' });
        const rec = await sync.matchTrack(tid, { query });
        if (rec.status === 'auto') { rec.status = 'review'; rec.videoId = null; store.save(); } // a manual search always lets you choose
        return json(res, 200, rec);
      }
    }
    return json(res, 404, { error: 'not found' });
  }

  return new Promise((resolve) => server.listen(cfg.port, cfg.host, () => resolve(server)));
}

function describe(label, r) {
  if (label === 'import') return `Imported "${r.playlist.name}": ${r.playlist.trackIds.length} tracks${r.skipped ? ` (${r.skipped} podcasts/local files skipped)` : ''}.`;
  if (label === 'match') return `Searched ${r.searched}: ${r.auto} auto-matched, ${r.review} need review${r.errors ? `, ${r.errors} errors (last: ${r.lastError})` : ''}.`;
  if (label === 'push') return `YouTube playlist updated: ${r.added} added, ${r.removed} removed.`;
  return 'Done.';
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}

const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' }); res.end(body); };
const html = (res, body, code = 200) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https://i.ytimg.com; frame-src https://www.youtube-nocookie.com https://www.youtube.com; style-src 'self'; script-src 'self'; frame-ancestors 'none'");
  send(res, code, 'text/html; charset=utf-8', body);
};
const json = (res, code, data) => send(res, code, 'application/json', JSON.stringify(data));
const redirect = (res, location) => { res.writeHead(302, { Location: location }); res.end(); };
