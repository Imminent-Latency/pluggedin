// Isolated-world content script: relays messages from page-hook.js to the extension's background.
const api = globalThis.browser ?? globalThis.chrome;
window.addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin) return;
  const d = e.data;
  if (!d || d.source !== 'sptyt-hook') return;
  if (d.type === 'token' && typeof d.token === 'string' && d.token.length < 8192) {
    api.runtime.sendMessage({ kind: 'token', token: d.token }).catch?.(() => {});
  } else if (d.type === 'capture' && typeof d.playlistId === 'string' && Array.isArray(d.tracks)) {
    api.runtime.sendMessage({
      kind: 'capture',
      playlistId: d.playlistId.slice(0, 40),
      playlistName: String(d.playlistName || '').slice(0, 300),
      tracks: d.tracks.slice(0, 2000),
    }).catch?.(() => {});
  }
});
