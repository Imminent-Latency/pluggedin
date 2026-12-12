const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);
const ask = (msg) => api.runtime.sendMessage(msg).then((r) => { if (r?.error) throw new Error(r.error); return r; });
const say = (text, err = false) => { $('msg').textContent = text; $('msg').className = err ? 'err' : ''; };

function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

async function refresh() {
  const s = await ask({ kind: 'status' });
  $('server').value = s.serverUrl;
  const srv = $('st-server');
  srv.className = s.server?.ok ? 'ok' : 'bad';
  srv.textContent = s.server?.ok ? `Local app running at ${s.serverUrl}` : `Local app not reachable at ${s.serverUrl} (run "npm start")`;
  const tok = $('st-token');
  tok.className = s.token ? 'ok' : 'bad';
  tok.textContent = s.token ? `Spotify session seen ${s.token.ageMin} min ago` : 'No Spotify session yet: open or reload open.spotify.com';
  const box = $('captures');
  box.replaceChildren();
  if (!s.captures.length) box.append(el('p', { className: 'hint', textContent: 'Nothing captured yet.' }));
  for (const c of s.captures) {
    const send = el('button', { textContent: 'Send' });
    send.onclick = async () => { try { say('Sending…'); const r = await ask({ kind: 'sendCaptured', id: c.id }); say(`Sent: ${r.imported.map((x) => `${x.name} (${x.tracks})`).join(', ')}`); } catch (e) { say(e.message, true); } };
    const clear = el('button', { textContent: 'Clear' });
    clear.onclick = async () => { await ask({ kind: 'clearCaptured', id: c.id }); refresh(); };
    box.append(el('div', { className: 'cap' }, el('span', { textContent: `${c.name} · ${c.count} tracks` }), el('span', {}, send, ' ', clear)));
  }
}

$('list').onclick = async () => {
  try {
    say('Reading your playlists…');
    const { playlists } = await ask({ kind: 'listPlaylists' });
    const box = $('lists');
    box.replaceChildren(...playlists.map((p) => {
      const cb = el('input', { type: 'checkbox' });
      cb.dataset.p = JSON.stringify(p);
      cb.style.width = 'auto';
      return el('label', {}, cb, ` ${p.name}${p.total != null ? ` (${p.total})` : ''}${p.owner && p.owner !== 'you' ? ` · ${p.owner}` : ''}`);
    }));
    $('send').hidden = false;
    say(`${playlists.length} playlists. Tick the ones to send.`);
  } catch (e) { say(e.message, true); }
};

$('send').onclick = async () => {
  const chosen = [...document.querySelectorAll('#lists input:checked')].map((cb) => JSON.parse(cb.dataset.p));
  if (!chosen.length) return say('Tick at least one playlist.', true);
  try {
    say(`Reading ${chosen.length} playlist(s)…`);
    const r = await ask({ kind: 'sendPlaylists', playlists: chosen });
    say(`Sent to the app: ${r.imported.map((x) => `${x.name} (${x.tracks} tracks)`).join(', ')}. Open the app to match them.`);
  } catch (e) { say(e.message, true); }
};

$('save').onclick = async () => {
  try { await ask({ kind: 'saveSettings', serverUrl: $('server').value }); say('Saved.'); refresh(); } catch (e) { say(e.message, true); }
};

refresh().catch((e) => say(e.message, true));
