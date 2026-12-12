// Runs inside the open.spotify.com page (MAIN world). It only observes: it notes the bearer token the
// web player already sends, and copies track info out of playlist responses the page already received.
// It makes no requests of its own. Data goes to bridge.js via window.postMessage.
(() => {
  if (window.__sptytHooked) return;
  window.__sptytHooked = true;
  const TAG = 'sptyt-hook';
  const TRACK_URI = /^spotify:track:[A-Za-z0-9]{22}$/;
  const PLAYLIST_ID = /spotify:playlist:([A-Za-z0-9]{22})/;
  let lastToken = '';
  const post = (msg) => window.postMessage({ source: TAG, ...msg }, location.origin);

  const isSpotifyHost = (url) => { try { return /(^|\.)spotify\.com$/.test(new URL(url, location.href).hostname); } catch { return false; } };

  function noteAuth(url, auth) {
    if (!auth || !/^Bearer\s+/i.test(auth) || !isSpotifyHost(url)) return;
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    if (!token || token === lastToken) return;
    lastToken = token;
    post({ type: 'token', token });
  }

  function headerFrom(h, name) {
    if (!h) return null;
    if (typeof Headers !== 'undefined' && h instanceof Headers) return h.get(name);
    if (Array.isArray(h)) { const e = h.find(([k]) => String(k).toLowerCase() === name); return e ? e[1] : null; }
    for (const k of Object.keys(h)) if (k.toLowerCase() === name) return h[k];
    return null;
  }

  function interesting(url) {
    try {
      const u = new URL(url, location.href);
      if (/^api-partner\.spotify\.com$/.test(u.hostname) && u.pathname.includes('/pathfinder/')) return true;
      if (u.hostname === 'api.spotify.com' && /^\/v1\/(playlists\/[^/]+\/(items|tracks)|me\/tracks)/.test(u.pathname)) return true;
    } catch { /* ignore */ }
    return false;
  }

  // ---- extraction (kept in step with src/spotify/normalize.js) ----
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  function compact(o) {
    let artists = [];
    if (Array.isArray(o.artists)) artists = o.artists.map((a) => (typeof a === 'string' ? a : a?.name || a?.profile?.name));
    else if (Array.isArray(o.artists?.items)) artists = o.artists.items.map((a) => a?.profile?.name || a?.name);
    const dur = [o.duration_ms, o.duration?.totalMilliseconds, o.trackDuration?.totalMilliseconds].map(Number).find((n) => Number.isFinite(n) && n > 0);
    return {
      uri: o.uri,
      name: str(o.name),
      artists: artists.map(str).filter(Boolean),
      album: str(o.album?.name) || str(o.albumOfTrack?.name),
      durationMs: dur || null,
      isrc: str(o.external_ids?.isrc) || null,
    };
  }

  function extract(json) {
    const tracks = [];
    const seen = new Set();
    const playlists = {};
    let budget = 300000;
    const walk = (v, depth) => {
      if (!v || typeof v !== 'object' || depth > 60 || budget-- <= 0) return;
      if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return; }
      if (typeof v.uri === 'string') {
        if (TRACK_URI.test(v.uri) && str(v.name) && !seen.has(v.uri)) { seen.add(v.uri); tracks.push(compact(v)); }
        const pm = v.uri.match(/^spotify:playlist:([A-Za-z0-9]{22})$/);
        if (pm && str(v.name)) playlists[pm[1]] = str(v.name);
      }
      for (const k of Object.keys(v)) walk(v[k], depth + 1);
    };
    walk(json, 0);
    return { tracks, playlists };
  }

  function contextFrom(url, bodyText) {
    let op = '';
    let varsUri = '';
    try { op = new URL(url, location.href).searchParams.get('operationName') || ''; } catch { /* ignore */ }
    if (bodyText) {
      try {
        const b = JSON.parse(bodyText);
        op = b.operationName || op;
        varsUri = b.variables?.uri || '';
      } catch { /* ignore */ }
    }
    const fromUrl = String(url).match(/\/v1\/playlists\/([A-Za-z0-9]{22})\//);
    const fromVars = varsUri.match(PLAYLIST_ID);
    const fromPage = location.pathname.match(/^\/playlist\/([A-Za-z0-9]{22})/);
    let playlistId = fromUrl?.[1] || fromVars?.[1] || null;
    if (!playlistId && (/librarytracks/i.test(op) || /\/v1\/me\/tracks/.test(url) || varsUri === 'spotify:collection:tracks')) playlistId = 'liked';
    if (!playlistId && fromPage) playlistId = fromPage[1];
    return { op, playlistId, fromPage: fromPage?.[1] || null };
  }

  function accept(ctx, url) {
    if (/recommend|suggest|enhance|similar|radio/i.test(ctx.op)) return false;
    if (/\/v1\//.test(url)) return Boolean(ctx.playlistId);
    if (ctx.op) return /playlist|librarytracks/i.test(ctx.op) && Boolean(ctx.playlistId);
    return Boolean(ctx.playlistId && ctx.playlistId === ctx.fromPage);
  }

  function inspect(url, bodyText, json) {
    const ctx = contextFrom(url, bodyText);
    if (!accept(ctx, url)) return;
    const { tracks, playlists } = extract(json);
    if (!tracks.length) return;
    post({ type: 'capture', playlistId: ctx.playlistId, playlistName: playlists[ctx.playlistId] || (ctx.playlistId === 'liked' ? 'Liked Songs' : ''), tracks, op: ctx.op });
  }

  // ---- fetch ----
  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input?.url ?? String(input);
    let bodyPromise = Promise.resolve(typeof init?.body === 'string' ? init.body : null);
    try {
      const req = typeof Request !== 'undefined' && input instanceof Request ? input : null;
      noteAuth(url, headerFrom(init?.headers, 'authorization') || req?.headers.get('authorization'));
      if (req && init?.body == null && interesting(url)) bodyPromise = req.clone().text().catch(() => null);
    } catch { /* never break the page */ }
    const p = origFetch.apply(this, arguments);
    if (interesting(url)) {
      p.then((res) => {
        if (!res.ok || !/json/.test(res.headers.get('content-type') || '')) return;
        Promise.all([bodyPromise, res.clone().json()]).then(([body, json]) => inspect(url, body, json)).catch(() => {});
      }).catch(() => {});
    }
    return p;
  };

  // ---- XMLHttpRequest ----
  const XO = XMLHttpRequest.prototype.open;
  const XH = XMLHttpRequest.prototype.setRequestHeader;
  const XS = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) { this.__sptytUrl = String(url); return XO.apply(this, arguments); };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) {
    try { if (String(k).toLowerCase() === 'authorization') noteAuth(this.__sptytUrl, v); } catch { /* ignore */ }
    return XH.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    const url = this.__sptytUrl;
    if (url && interesting(url)) {
      this.addEventListener('load', () => {
        try {
          if (this.status < 200 || this.status >= 300) return;
          const json = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
          inspect(url, typeof body === 'string' ? body : null, json);
        } catch { /* ignore */ }
      });
    }
    return XS.apply(this, arguments);
  };
})();
