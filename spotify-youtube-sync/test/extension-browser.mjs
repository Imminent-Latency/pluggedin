// Optional browser test for the extension (needs Playwright + Chromium; not part of `npm test`).
// Loads the unpacked extension, serves a fake open.spotify.com page that makes web-player-style
// requests, and checks both extension paths end up in the local app.
//   node test/extension-browser.mjs
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createMock, IDS } from './mock-services.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ext = resolve(import.meta.dirname, '../extension');
const shots = process.env.SHOTS_DIR;

const mock = createMock();
const mockPort = await mock.listen();
const appPort = 20000 + Math.floor(Math.random() * 20000);
const dataDir = mkdtempSync(join(tmpdir(), 'sptyt-ext-'));
Object.assign(process.env, {
  SYNC_ENV_FILE: join(dataDir, 'none'), PORT: String(appPort), DATA_DIR: dataDir, YT_SEARCH: 'dataapi', YOUTUBE_API_KEY: 'yt-key',
  YOUTUBE_API_BASE: `http://127.0.0.1:${mockPort}/youtube/v3`,
});
const { loadConfig } = await import('../src/config.js');
const { Store } = await import('../src/store.js');
const { SpotifyOfficial } = await import('../src/spotify/official.js');
const { YouTubeAccount } = await import('../src/youtube/account.js');
const { createSearch } = await import('../src/youtube/search.js');
const { Sync } = await import('../src/sync.js');
const { startServer } = await import('../src/server.js');
const cfg = loadConfig();
const store = new Store(cfg.dataDir);
const youtube = new YouTubeAccount(cfg, store);
const sync = new Sync({ store, spotify: new SpotifyOfficial(cfg, store), search: createSearch(cfg, store, youtube), youtube });
const server = await startServer({ cfg, store, spotify: sync.spotify, youtube, search: sync.search, sync });

// A token the mock Spotify API accepts, standing in for the web player's own token.
const tok = await (await fetch(`http://127.0.0.1:${mockPort}/spotify-accounts/api/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=sp-refresh&client_id=x' })).json();

const gql = (uri, name, artist, ms) => ({ itemV2: { data: { __typename: 'Track', uri, name, trackDuration: { totalMilliseconds: ms }, artists: { items: [{ profile: { name: artist } }] }, albumOfTrack: { name: 'LP', uri: 'spotify:album:abc' } } } });
const playlistResponse = { data: { playlistV2: { __typename: 'Playlist', uri: `spotify:playlist:${IDS.roadTrip}`, name: 'Road Trip', ownerV2: { data: { name: 'Liam' } },
  content: { totalCount: 2, items: [gql(`spotify:track:${IDS.hello}`, 'Hello', 'Adele', 295000), gql(`spotify:track:${IDS.stay}`, 'Stay', 'Rihanna', 240000)] } } } };
const recsResponse = { data: { seoRecommendedTrack: { items: [gql('spotify:track:RECOMMENDEDxxxxxxxxxxx', 'Not in playlist', 'Someone', 200000)] } } };

const page = `<!doctype html><title>loading</title><script>
(async () => {
  const h = { authorization: 'Bearer ${tok.access_token}', 'content-type': 'application/json;charset=UTF-8' };
  const q = (operationName) => fetch('https://api-partner.spotify.com/pathfinder/v2/query', { method: 'POST', headers: h,
    body: JSON.stringify({ variables: { uri: 'spotify:playlist:${IDS.roadTrip}', offset: 0, limit: 25 }, operationName, extensions: { persistedQuery: { version: 1, sha256Hash: 'x' } } }) }).then(r => r.json());
  await q('fetchPlaylist');
  await q('internalLinkRecommenderTrack');
  document.title = 'done';
})();
</script>`;

const profile = mkdtempSync(join(tmpdir(), 'sptyt-profile-'));
const ctx = await chromium.launchPersistentContext(profile, {
  channel: 'chromium', headless: true, viewport: { width: 1200, height: 900 },
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
let failed = false;
try {
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const extId = new URL(sw.url()).host;
  await sw.evaluate(([a, s]) => chrome.storage.local.set({ apiBase: a, serverUrl: s }), [`http://127.0.0.1:${mockPort}/v1`, `http://127.0.0.1:${appPort}`]);

  await ctx.route('https://open.spotify.com/**', (r) => r.fulfill({ contentType: 'text/html', body: page }));
  await ctx.route('https://api-partner.spotify.com/**', (r) => {
    const op = JSON.parse(r.request().postData() || '{}').operationName;
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(op === 'fetchPlaylist' ? playlistResponse : recsResponse), headers: { 'access-control-allow-origin': '*' } });
  });

  const sp = await ctx.newPage();
  await sp.goto(`https://open.spotify.com/playlist/${IDS.roadTrip}`);
  await sp.waitForFunction(() => document.title === 'done');
  await sp.waitForTimeout(500);

  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 400, height: 600 });
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.waitForSelector('#st-token.ok', { timeout: 5000 });
  await popup.waitForSelector('#st-server.ok', { timeout: 5000 });
  const capText = await popup.textContent('#captures');
  assert.match(capText, /Road Trip · 2 tracks/, 'passive capture should hold exactly the 2 playlist tracks, not the recommendation');
  console.log('ok - token captured and playlist tracks captured passively (recommendation ignored)');

  // Path A: session API
  await popup.click('#list');
  await popup.waitForSelector('#lists input');
  const labels = await popup.$$eval('#lists label', (ls) => ls.map((l) => l.textContent.trim()));
  assert.ok(labels.some((l) => l.startsWith('Chill')), labels.join(' | '));
  await popup.locator('#lists label', { hasText: 'Chill' }).locator('input').check();
  if (shots) await popup.screenshot({ path: join(shots, 'extension-popup.png') });
  await popup.click('#send');
  await popup.waitForFunction(() => /Sent to the app/.test(document.getElementById('msg').textContent), null, { timeout: 8000 });
  assert.equal(store.state.playlists[IDS.chill].source, 'session:session-api');
  assert.equal(store.state.playlists[IDS.chill].trackIds.length, 2);
  assert.equal(store.state.tracks[IDS.stayAlt].isrc, 'USUM71214033');
  console.log('ok - path A (session API) sent "Chill" with ISRCs to the local app');

  // Path B: passive capture
  await popup.locator('.cap', { hasText: 'Road Trip' }).locator('button', { hasText: 'Send' }).click();
  await popup.waitForFunction(() => /^Sent:/.test(document.getElementById('msg').textContent), null, { timeout: 8000 });
  assert.equal(store.state.playlists[IDS.roadTrip].source, 'session:passive');
  assert.deepEqual(store.state.playlists[IDS.roadTrip].trackIds, [IDS.hello, IDS.stay]);
  console.log('ok - path B (passive capture) sent "Road Trip" to the local app');

  // Token must not have reached the local app.
  const { readFileSync } = await import('node:fs');
  store.save();
  assert.ok(!readFileSync(join(dataDir, 'state.json'), 'utf8').includes(tok.access_token));
  console.log('ok - the session token never reached the local app');

  if (shots) {
    await sync.matchPlaylist(IDS.roadTrip);
    await sync.matchPlaylist(IDS.chill);
    const ui = await ctx.newPage();
    await ui.goto(`http://127.0.0.1:${appPort}/`);
    await ui.screenshot({ path: join(shots, 'app-dashboard.png'), fullPage: true });
    await ui.goto(`http://127.0.0.1:${appPort}/playlist/${IDS.roadTrip}`);
    await ui.screenshot({ path: join(shots, 'app-review.png'), fullPage: true });
  }
} catch (e) {
  failed = true;
  console.error('FAILED:', e.message);
} finally {
  await ctx.close();
  server.close();
  await mock.close();
  rmSync(profile, { recursive: true, force: true });
  rmSync(dataDir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
