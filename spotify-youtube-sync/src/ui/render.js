// Server-rendered HTML for the local UI. Everything user- or API-provided goes through h().
import { escapeHtml as h } from '../util.js';

const fmt = (sec) => (sec == null ? '?' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`);
const thumb = (id) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
const watch = (id) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

export function layout(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${h(title)}</title><link rel="stylesheet" href="/static/style.css"></head>
<body><header><a href="/" class="brand">Spotify → YouTube sync</a><span class="tag">proof of concept · runs only on this computer</span></header>
<main>${body}</main><div id="toast" role="status" aria-live="polite"></div><script src="/static/app.js" type="module"></script></body></html>`;
}

export const sourceLabel = (src) => ({ official: 'Spotify API (official)', 'session:session-api': 'web session (unofficial)', 'session:passive': 'web session, captured (unofficial)' })[src] || src;

const badge = (status) => {
  const label = { auto: 'Auto-matched', picked: 'Your pick', review: 'Needs review', skipped: 'No match (you said)', none: 'No match' }[status] || 'Not matched yet';
  return `<span class="badge b-${h(status || 'unmatched')}">${label}</span>`;
};

export function dashboard({ cfg, store, spotify, youtube, searchProblem, sync }) {
  const st = store.state;
  const tok = store.tokens;
  const q = st.quota?.date ? st.quota : { searches: 0, units: 0 };

  const spotifyCard = !spotify.configured
    ? `<p class="warn">Set <code>SPOTIFY_CLIENT_ID</code> in <code>.env</code>, then restart. See README step 1.</p>`
    : !spotify.connected
      ? `<p><a class="btn primary" href="/auth/spotify">Connect Spotify</a></p><p class="muted">Redirect URI to register in your Spotify app: <code>${h(cfg.spotify.redirectUri)}</code></p>`
      : `<p>Connected as <b>${h(tok.spotify.user?.name)}</b> (${h(tok.spotify.user?.product || 'unknown plan')})</p>
         <p><button class="btn primary" data-action="load-playlists">Load my playlists</button>
         <button class="btn" data-action="post" data-url="/api/spotify/disconnect" data-confirm="Forget the saved Spotify login on this computer?">Disconnect</button></p>`;

  const sessionCard = st.session?.lastIngestAt
    ? `<p>Last data from the extension: <b>${h(new Date(st.session.lastIngestAt).toLocaleString())}</b> (${h(st.session.via)}, ${h(st.session.playlists)} playlist(s))</p>`
    : `<p class="muted">Nothing received yet. Install the extension from the <code>extension/</code> folder (README step 4), open open.spotify.com, and use its popup.</p>`;

  const ytCard = `
    <p>Search: ${searchProblem ? `<span class="warn">${h(searchProblem)}</span>` : `<b>${h(cfg.youtube.searchProvider)}</b>${cfg.youtube.searchProvider === 'ytmusic' ? ' <span class="muted">(unofficial)</span>' : ''}`}</p>
    <p class="muted">Today (Pacific): ${h(q.searches)} Data API searches, ${h(q.units)} quota units used.</p>
    ${!youtube.configured
      ? `<p class="muted">To write real YouTube playlists, set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> (README step 2). Matching and export work without it.</p>`
      : !youtube.connected
        ? `<p><a class="btn" href="/auth/google">Connect YouTube</a></p>`
        : `<p>YouTube account: <b>${h(tok.google.channel)}</b> <button class="btn small" data-action="post" data-url="/api/google/disconnect" data-confirm="Forget the saved YouTube login on this computer?">Disconnect</button></p>`}`;

  const imported = Object.values(st.playlists).sort((a, b) => a.name.localeCompare(b.name));
  const importedRows = imported.map((p) => {
    const c = sync.summary(p.id);
    const yt = p.youtube?.playlistId ? `<a href="https://www.youtube.com/playlist?list=${encodeURIComponent(p.youtube.playlistId)}" target="_blank" rel="noopener">open</a>` : '—';
    return `<tr><td><a href="/playlist/${encodeURIComponent(p.id)}">${h(p.name)}</a></td><td>${h(sourceLabel(p.source))}</td><td>${c.total}</td>
      <td>${c.auto + c.picked}</td><td>${c.review ? `<a href="/playlist/${encodeURIComponent(p.id)}?view=review"><b>${c.review}</b></a>` : 0}</td><td>${c.unmatched}</td><td>${yt}</td></tr>`;
  }).join('');

  const official = st.officialPlaylists || [];
  const officialRows = official.map((p) => `<tr><td>${h(p.name)}</td><td>${h(p.owner)}</td><td>${p.total ?? ''}</td>
    <td><button class="btn small" data-action="job" data-url="/api/playlists/${encodeURIComponent(p.id)}/import-official">${st.playlists[p.id] ? 'Re-import' : 'Import'}</button></td></tr>`).join('');

  return layout('Spotify → YouTube sync', `
  <section class="grid">
    <div class="card"><h2>1a · Spotify (official API)</h2>${spotifyCard}</div>
    <div class="card"><h2>1b · Spotify (your web session, unofficial)</h2>${sessionCard}</div>
    <div class="card"><h2>2 · YouTube</h2>${ytCard}</div>
  </section>
  <div id="job"></div>
  <section class="card"><h2>Imported playlists</h2>
    ${imported.length ? `<table><thead><tr><th>Playlist</th><th>Came from</th><th>Tracks</th><th>Matched</th><th>Needs review</th><th>Not matched yet</th><th>YouTube</th></tr></thead><tbody>${importedRows}</tbody></table>`
      : '<p class="muted">None yet. Import one from your Spotify list below, or send one from the extension.</p>'}
  </section>
  ${spotify.connected ? `<section class="card"><h2>Your Spotify playlists (official API)</h2>
    ${official.length ? `<table><thead><tr><th>Name</th><th>Owner</th><th>Tracks</th><th></th></tr></thead><tbody>${officialRows}</tbody></table>
    <p class="muted">Spotify's Personal tier may refuse to read playlists you don't own or collaborate on. For those, use the extension.</p>`
      : '<p class="muted">Click "Load my playlists" above.</p>'}</section>` : ''}
  `);
}

export function playlistPage({ pl, store, sync, view, canPush, searchProblem }) {
  const st = store.state;
  const c = sync.summary(pl.id);
  const ids = sync.desiredVideoIds(pl.id);
  const quick = ids.length ? `https://www.youtube.com/watch_videos?video_ids=${ids.slice(0, 50).join(',')}` : null;
  const showReview = view === 'review' || (view !== 'all' && c.review > 0);
  const trackIds = showReview ? pl.trackIds.filter((t) => st.matches[t]?.status === 'review') : pl.trackIds;
  const rows = trackIds.map((tid, i) => trackRow(st, tid, showReview ? pl.trackIds.indexOf(tid) : i, showReview)).join('');
  const ytLink = pl.youtube?.playlistId ? `<a href="https://www.youtube.com/playlist?list=${encodeURIComponent(pl.youtube.playlistId)}" target="_blank" rel="noopener">YouTube playlist</a> · last push ${h(pl.youtube.lastPushAt ? new Date(pl.youtube.lastPushAt).toLocaleString() : 'never')}` : 'No YouTube playlist yet';

  return layout(pl.name, `
  <p><a href="/">← All playlists</a></p>
  <section class="card" data-playlist="${h(pl.id)}">
    <h1>${h(pl.name)}</h1>
    <p class="muted">${pl.owner ? `${h(pl.owner)} · ` : ''}from ${h(sourceLabel(pl.source))} · imported ${h(new Date(pl.importedAt).toLocaleString())} · ${ytLink}</p>
    <p class="counts"><span>${c.total} tracks</span> ${badge('auto')} ${c.auto} ${badge('picked')} ${c.picked} ${badge('review')} ${c.review} ${badge('skipped')} ${c.skipped} ${badge()} ${c.unmatched}</p>
    <p class="actions">
      ${pl.source === 'official' ? `<button class="btn" data-action="job" data-url="/api/playlists/${encodeURIComponent(pl.id)}/import-official">Re-import from Spotify</button>` : ''}
      <button class="btn primary" data-action="job" data-url="/api/playlists/${encodeURIComponent(pl.id)}/match" ${searchProblem ? 'disabled' : ''}>Match new tracks</button>
      <button class="btn" data-action="job" data-url="/api/playlists/${encodeURIComponent(pl.id)}/match" data-body='{"force":true}' data-confirm="Re-search every track that isn't your pick? This uses search quota." ${searchProblem ? 'disabled' : ''}>Re-match all</button>
      <button class="btn" data-action="job" data-url="/api/playlists/${encodeURIComponent(pl.id)}/push" ${canPush ? '' : 'disabled title="Connect YouTube on the main page first"'}>Push to YouTube playlist</button>
      <a class="btn" href="/api/playlists/${encodeURIComponent(pl.id)}/export">Export JSON</a>
      ${quick ? `<a class="btn" href="${h(quick)}" target="_blank" rel="noopener" title="Unsaved YouTube queue of the first 50 matches; no login (may not work)">Quick play first 50</a>` : ''}
    </p>
    ${searchProblem ? `<p class="warn">${h(searchProblem)}</p>` : ''}
    <div id="job"></div>
  </section>
  <nav class="tabs"><a href="?view=review" class="${showReview ? 'on' : ''}">Needs review (${c.review})</a><a href="?view=all" class="${showReview ? '' : 'on'}">All tracks (${c.total})</a></nav>
  <section class="tracks">${rows || `<p class="muted card">${showReview ? 'Nothing needs review.' : 'No tracks.'}</p>`}</section>`);
}

export function trackRow(st, tid, index, open = false) {
  const t = st.tracks[tid];
  const m = st.matches[tid];
  const chosen = m?.videoId && (m.status === 'auto' || m.status === 'picked')
    ? `<a class="chosen" href="${watch(m.videoId)}" target="_blank" rel="noopener"><img loading="lazy" src="${thumb(m.videoId)}" alt=""><span><b>${h(m.title || m.videoId)}</b><br><span class="muted">${h(m.channel || '')} · ${fmt(m.durationSec)}</span></span></a>`
    : '<span></span>';
  return `<article class="track card" id="t-${h(tid)}" data-track="${h(tid)}">
    <div class="trow">
      <span class="idx">${index + 1}</span>
      <div class="meta"><b>${h(t.name)}</b><br><span class="muted">${h(t.artists.join(', '))} · ${h(t.album)} · ${fmt(t.durationMs / 1000)}${t.isrc ? ` · ISRC ${h(t.isrc)}` : ''}</span></div>
      ${badge(m?.status)}
      ${chosen}
      <button class="btn small" data-action="toggle">${open ? 'Hide' : m?.status === 'review' ? 'Review' : 'Change'}</button>
    </div>
    <div class="review" ${open ? '' : 'hidden'}>${reviewPanel(t, m)}</div>
  </article>`;
}

function reviewPanel(t, m) {
  const cands = (m?.candidates || []).map((c) => {
    const d = c.detail || {};
    const why = [];
    if (d.penalty) why.push('different version (live/remix/cover…)');
    if (d.delta != null && d.delta > 15) why.push(`length off by ${Math.round(d.delta)}s`);
    if (d.artist != null && d.artist < 55) why.push('artist doesn’t match');
    if (d.title != null && d.title < 60) why.push('title doesn’t match');
    const chosen = m?.videoId === c.videoId && (m.status === 'auto' || m.status === 'picked');
    return `<div class="cand ${chosen ? 'is-chosen' : ''}">
      <div class="player" data-video="${h(c.videoId)}"><img loading="lazy" src="${thumb(c.videoId)}" alt=""><button class="play" data-action="preview" title="Preview here">▶</button></div>
      <div class="ctext"><a href="${watch(c.videoId)}" target="_blank" rel="noopener"><b>${h(c.title)}</b></a><br>
        <span class="muted">${h(c.channel)} · ${fmt(c.durationSec)}${d.delta != null ? ` (${d.delta === 0 ? 'same length' : `${d.delta}s off`})` : ''}${c.isSong ? ' · official audio (Topic)' : ''}</span><br>
        <span class="score" title="title ${d.title} · artist ${d.artist} · length ${d.duration} · penalty ${d.penalty}">score ${c.score ?? '?'}</span>
        ${why.length ? `<span class="muted"> · ${h(why.join(', '))}</span>` : ''}
      </div>
      <button class="btn small ${chosen ? '' : 'primary'}" data-action="pick" data-video="${h(c.videoId)}" ${chosen ? 'disabled' : ''}>${chosen ? 'Chosen' : 'Pick this'}</button>
    </div>`;
  }).join('');
  return `${cands ? `<div class="cands">${cands}</div>` : '<p class="muted">No candidates found.</p>'}
    <div class="manual">
      <form data-action="pick-url"><input name="url" placeholder="Paste a YouTube link or video ID" required><button class="btn small">Use this link</button></form>
      <form data-action="research"><input name="query" placeholder="Search again, e.g. ${h(`${t.artists[0] || ''} ${t.name}`)}" required><button class="btn small">Search</button></form>
      <button class="btn small" data-action="skip">No good match</button>
      ${m?.status === 'picked' || m?.status === 'skipped' ? '<button class="btn small" data-action="unpick">Forget my choice</button>' : ''}
    </div>`;
}

export function messagePage(title, text, ok = true) {
  return layout(title, `<section class="card"><h1>${h(title)}</h1><p class="${ok ? '' : 'warn'}">${h(text)}</p><p><a class="btn" href="/">Back to the app</a></p></section>`);
}
