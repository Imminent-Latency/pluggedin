// Client-side behaviour for the local UI (no framework).
const toast = (msg, bad = false) => {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = bad ? 'show bad' : 'show';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.className = ''), 5000);
};

async function post(url, body = {}) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

const playlistId = () => document.querySelector('[data-playlist]')?.dataset.playlist || '';

async function refreshTrack(article, open) {
  const tid = article.dataset.track;
  const res = await fetch(`/fragment/track/${tid}?playlist=${encodeURIComponent(playlistId())}&open=${open ? 1 : 0}`);
  const tmp = document.createElement('div');
  tmp.innerHTML = await res.text();
  article.replaceWith(tmp.firstElementChild);
}

async function watchJob(job) {
  const box = document.getElementById('job');
  for (;;) {
    box.innerHTML = '';
    const p = document.createElement('div');
    p.className = `jobbox ${job.status}`;
    const pct = job.total ? Math.round((100 * job.done) / job.total) : 0;
    p.innerHTML = '<b></b> <span></span><div class="bar"><i></i></div>';
    p.querySelector('i').style.width = `${pct}%`;
    p.querySelector('b').textContent = `${job.label}: ${job.status}`;
    p.querySelector('span').textContent = job.status === 'running' ? `${job.done}/${job.total || '?'}` : job.message;
    box.append(p);
    if (job.status !== 'running') break;
    await new Promise((r) => setTimeout(r, 1000));
    job = await (await fetch(`/api/jobs/${job.id}`)).json();
  }
  if (job.status === 'done' || job.status === 'paused') setTimeout(() => location.reload(), job.status === 'done' ? 1200 : 4000);
}

document.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn || btn.tagName === 'FORM') return;
  const action = btn.dataset.action;
  const article = btn.closest('[data-track]');
  try {
    if (btn.dataset.confirm && !confirm(btn.dataset.confirm)) return;
    if (action === 'toggle') {
      const panel = article.querySelector('.review');
      panel.hidden = !panel.hidden;
      btn.textContent = panel.hidden ? 'Change' : 'Hide';
      return;
    }
    if (action === 'preview') {
      const box = btn.closest('.player');
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(box.dataset.video)}?autoplay=1`;
      f.allow = 'autoplay; encrypted-media';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allowFullscreen = true;
      box.replaceChildren(f);
      return;
    }
    btn.disabled = true;
    if (action === 'load-playlists') { const r = await post('/api/spotify/playlists'); toast(`Loaded ${r.count} playlists`); location.reload(); return; }
    if (action === 'post') { await post(btn.dataset.url); location.reload(); return; }
    if (action === 'job') { const job = await post(btn.dataset.url, btn.dataset.body ? JSON.parse(btn.dataset.body) : {}); await watchJob(job); return; }
    const tid = article.dataset.track;
    if (action === 'pick') { await post(`/api/tracks/${tid}/pick`, { videoId: btn.dataset.video }); toast('Saved. This pick will be remembered.'); await refreshTrack(article, false); return; }
    if (action === 'skip') { await post(`/api/tracks/${tid}/skip`); toast('Marked as "no good match". Remembered.'); await refreshTrack(article, false); return; }
    if (action === 'unpick') { await post(`/api/tracks/${tid}/unpick`); await refreshTrack(article, true); return; }
  } catch (e) {
    toast(e.message, true);
  } finally {
    btn.disabled = false;
  }
});

document.addEventListener('submit', async (ev) => {
  const form = ev.target.closest('form[data-action]');
  if (!form) return;
  ev.preventDefault();
  const article = form.closest('[data-track]');
  const tid = article.dataset.track;
  const input = form.querySelector('input');
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    if (form.dataset.action === 'pick-url') { await post(`/api/tracks/${tid}/pick`, { url: input.value }); toast('Saved. This pick will be remembered.'); await refreshTrack(article, false); }
    if (form.dataset.action === 'research') { await post(`/api/tracks/${tid}/research`, { query: input.value }); await refreshTrack(article, true); }
  } catch (e) {
    toast(e.message, true);
  } finally {
    button.disabled = false;
  }
});
