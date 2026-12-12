// End-to-end: the real app against stand-in Spotify/YouTube servers.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { createMock, IDS } from './mock-services.js';

let mock, mockPort, appPort, base, server, store, dataDir, sync, cfg;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function envFor(mp, ap, dir) {
  return {
    SYNC_ENV_FILE: join(dir, 'no.env'),
    PORT: String(ap),
    DATA_DIR: dir,
    SPOTIFY_CLIENT_ID: 'test-client',
    SPOTIFY_ACCOUNTS_BASE: `http://127.0.0.1:${mp}/spotify-accounts`,
    SPOTIFY_API_BASE: `http://127.0.0.1:${mp}/v1`,
    YT_SEARCH: 'dataapi',
    YOUTUBE_API_KEY: 'yt-key',
    YOUTUBE_API_BASE: `http://127.0.0.1:${mp}/youtube/v3`,
    GOOGLE_CLIENT_ID: 'gclient',
    GOOGLE_CLIENT_SECRET: 'gsecret',
    GOOGLE_AUTH_BASE: `http://127.0.0.1:${mp}/google/auth`,
    GOOGLE_TOKEN_URL: `http://127.0.0.1:${mp}/google/token`,
  };
}

// A tiny browser: follows redirects manually so cross-host hops work.
async function browse(url) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { redirect: 'manual' });
    if (r.status >= 300 && r.status < 400) { url = new URL(r.headers.get('location'), url).href; continue; }
    return { status: r.status, text: await r.text(), url };
  }
  throw new Error('too many redirects');
}
const post = async (path, body = {}, headers = {}) => {
  const r = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...headers }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => null) };
};
async function runJob(path, body) {
  let { data: job } = await post(path, body);
  while (job.status === 'running') { await sleep(50); job = await (await fetch(`${base}/api/jobs/${job.id}`)).json(); }
  return job;
}

before(async () => {
  mock = createMock();
  mockPort = await mock.listen();
  appPort = 20000 + Math.floor(Math.random() * 20000);
  dataDir = mkdtempSync(join(tmpdir(), 'sptyt-'));
  Object.assign(process.env, envFor(mockPort, appPort, dataDir));
  const { loadConfig } = await import('../src/config.js');
  const { Store } = await import('../src/store.js');
  const { SpotifyOfficial } = await import('../src/spotify/official.js');
  const { YouTubeAccount } = await import('../src/youtube/account.js');
  const { createSearch } = await import('../src/youtube/search.js');
  const { Sync } = await import('../src/sync.js');
  const { startServer } = await import('../src/server.js');
  cfg = loadConfig();
  store = new Store(cfg.dataDir);
  const spotify = new SpotifyOfficial(cfg, store);
  const youtube = new YouTubeAccount(cfg, store);
  const search = createSearch(cfg, store, youtube);
  sync = new Sync({ store, spotify, search, youtube });
  server = await startServer({ cfg, store, spotify, youtube, search, sync });
  base = `http://127.0.0.1:${appPort}`;
});

after(async () => {
  server?.close();
  await mock?.close();
  rmSync(dataDir, { recursive: true, force: true });
});

test('dashboard prompts to connect Spotify', async () => {
  const r = await browse(`${base}/`);
  assert.equal(r.status, 200);
  assert.match(r.text, /Connect Spotify/);
  assert.match(r.text, /127\.0\.0\.1:\d+\/callback/);
});

test('official route: PKCE login, list and import a playlist', async () => {
  const login = await browse(`${base}/auth/spotify`);
  assert.equal(login.status, 200, login.text);
  assert.match(login.text, /Signed in as Liam/);
  assert.ok(store.tokens.spotify.refresh_token);

  const list = await post('/api/spotify/playlists');
  assert.equal(list.data.count, 3); // Liked Songs + 2 playlists

  const job = await runJob(`/api/playlists/${IDS.roadTrip}/import-official`);
  assert.equal(job.status, 'done', job.message);
  assert.match(job.message, /5 tracks \(2 podcasts\/local files skipped\)/);
  assert.equal(store.state.tracks[IDS.hello].isrc, 'GBBKS1500214');
});

test('matching: clear ones auto, ambiguous ones queued with candidates', async () => {
  const job = await runJob(`/api/playlists/${IDS.roadTrip}/match`);
  assert.equal(job.status, 'done', job.message);
  const m = store.state.matches;
  assert.equal(m[IDS.hello].status, 'auto');
  assert.equal(m[IDS.hello].videoId, 'helloTopic0');
  assert.equal(m[IDS.bohemian].status, 'auto');
  assert.equal(m[IDS.stay].status, 'review');
  assert.ok(m[IDS.stay].candidates.length >= 2);
  assert.equal(m[IDS.shape].status, 'review');
  assert.equal(m[IDS.obscure].status, 'review');
  assert.equal(m[IDS.obscure].candidates.length, 0);
  assert.equal(mock.counters.search, 5);

  const page = await browse(`${base}/playlist/${IDS.roadTrip}`);
  assert.match(page.text, /Needs review \(3\)/);
  assert.match(page.text, /stayTopicA/);
});

test('review: pick, re-search, paste a link, skip', async () => {
  let r = await post(`/api/tracks/${IDS.stay}/pick`, { videoId: 'stayTopicB0' });
  assert.equal(r.status, 200);
  assert.equal(store.state.matches[IDS.stay].status, 'picked');
  assert.equal(store.state.picksByIsrc.USUM71214033.videoId, 'stayTopicB0');

  r = await post(`/api/tracks/${IDS.shape}/research`, { query: 'shape of you official audio' });
  assert.equal(r.status, 200);
  assert.equal(r.data.status, 'review'); // manual searches always let you choose
  assert.equal(r.data.candidates[0].videoId, 'shapeAudio0');
  r = await post(`/api/tracks/${IDS.shape}/pick`, { url: 'https://www.youtube.com/watch?v=shapeAudio0&t=3' });
  assert.equal(store.state.matches[IDS.shape].videoId, 'shapeAudio0');

  r = await post(`/api/tracks/${IDS.obscure}/pick`, { url: 'not a link' });
  assert.equal(r.status, 400);
  r = await post(`/api/tracks/${IDS.obscure}/skip`);
  assert.equal(store.state.matches[IDS.obscure].status, 'skipped');

  const frag = await browse(`${base}/fragment/track/${IDS.stay}?playlist=${IDS.roadTrip}`);
  assert.match(frag.text, /Your pick/);
});

test('remembered picks carry over to the same recording in another playlist (no new search)', async () => {
  const before = mock.counters.search;
  let job = await runJob(`/api/playlists/${IDS.chill}/import-official`); // /items 404 -> /tracks fallback
  assert.equal(job.status, 'done', job.message);
  job = await runJob(`/api/playlists/${IDS.chill}/match`);
  assert.equal(job.status, 'done');
  assert.equal(store.state.matches[IDS.stayAlt].status, 'picked');
  assert.equal(store.state.matches[IDS.stayAlt].videoId, 'stayTopicB0');
  assert.equal(mock.counters.search, before);
});

test('push: creates a YouTube playlist, is idempotent, removes tracks removed on Spotify', async () => {
  const g = await browse(`${base}/auth/google`);
  assert.match(g.text, /Connected to channel/);

  let job = await runJob(`/api/playlists/${IDS.roadTrip}/push`);
  assert.equal(job.status, 'done', job.message);
  const ytId = store.state.playlists[IDS.roadTrip].youtube.playlistId;
  const vids = () => mock.ytPlaylists[ytId].items.map((i) => i.videoId);
  assert.deepEqual(vids(), ['helloTopic0', 'stayTopicB0', 'bohoOfficia', 'shapeAudio0']);

  job = await runJob(`/api/playlists/${IDS.roadTrip}/push`);
  assert.match(job.message, /0 added, 0 removed/);

  // A manual addition on YouTube survives; a track removed on Spotify is removed on YouTube.
  mock.ytPlaylists[ytId].items.push({ id: 'PLImanual', videoId: 'manualAdd0' });
  const pl = mock.spotifyPlaylists[IDS.roadTrip];
  pl.tracks = pl.tracks.filter((t) => t.id !== IDS.bohemian);
  pl.snapshot = 's2';
  await runJob(`/api/playlists/${IDS.roadTrip}/import-official`);
  job = await runJob(`/api/playlists/${IDS.roadTrip}/push`);
  assert.match(job.message, /0 added, 1 removed/);
  assert.deepEqual(vids(), ['helloTopic0', 'stayTopicB0', 'shapeAudio0', 'manualAdd0']);
});

test('export JSON for the listening lobby', async () => {
  const r = await fetch(`${base}/api/playlists/${IDS.roadTrip}/export`);
  const data = await r.json();
  assert.equal(data.format, 'spotify-youtube-sync/v1');
  assert.equal(data.tracks[0].youtube.videoId, 'helloTopic0');
  assert.equal(data.tracks.find((t) => t.spotify.id === IDS.obscure).youtube, null);
});

test('unofficial route: ingest from the extension (web-player GraphQL shapes)', async () => {
  const sessionPl = 'SessionPL0000000000000';
  const gqlTrack = (id, name, artist, ms) => ({ __typename: 'Track', uri: `spotify:track:${id}`, name, trackDuration: { totalMilliseconds: ms }, artists: { items: [{ profile: { name: artist } }] }, albumOfTrack: { name: 'LP' } });
  const r = await post('/api/ingest', { via: 'passive', playlists: [{ id: sessionPl, name: 'Followed mix', tracks: [gqlTrack(IDS.hello, 'Hello', 'Adele', 295000), gqlTrack('Sess1aaaaaaaaaaaaaaaaa', 'Song X', 'Artist Y', 200000), { uri: 'spotify:episode:zzz', name: 'nope' }] }] }, { Origin: 'chrome-extension://abcdefghijklmnop' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.imported, [{ id: sessionPl, name: 'Followed mix', tracks: 2 }]);
  assert.equal(store.state.playlists[sessionPl].source, 'session:passive');
  assert.equal(store.state.tracks.Sess1aaaaaaaaaaaaaaaaa.artists[0], 'Artist Y');
});

test('local security checks', async () => {
  let r = await post('/api/spotify/playlists', {}, { Origin: 'https://evil.example' });
  assert.equal(r.status, 403);
  r = await fetch(`${base}/api/spotify/playlists`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' });
  assert.equal(r.status, 415);
  const { request } = await import('node:http');
  const status = await new Promise((resolve) => {
    const req = request({ host: '127.0.0.1', port: appPort, path: '/', headers: { Host: 'attacker.example' } }, (res) => resolve(res.statusCode));
    req.end();
  });
  assert.equal(status, 421);
});

test('search cap pauses matching cleanly', async () => {
  cfg.youtube.dailySearchCap = store.state.quota.searches; // already at cap
  const sessionPl = 'SessionPL0000000000000';
  const job = await runJob(`/api/playlists/${sessionPl}/match`);
  assert.equal(job.status, 'paused');
  assert.match(job.message, /Daily search cap/);
  cfg.youtube.dailySearchCap = 90;
});

test('headless CLI sync (for a cron/systemd timer) uses the saved logins', async () => {
  server.close(); // free the data files; the CLI is a separate process
  store.save();
  const pl = mock.spotifyPlaylists[IDS.roadTrip];
  pl.tracks.push({ type: 'track', id: IDS.bohemian, uri: `spotify:track:${IDS.bohemian}`, name: 'Bohemian Rhapsody - Remastered 2011', duration_ms: 354000, artists: [{ name: 'Queen' }], album: { name: 'x' }, external_ids: {} });
  pl.snapshot = 's3';
  // Async on purpose: the mock servers live in this process and must keep answering.
  const out = await new Promise((resolve) => execFile(process.execPath, ['src/cli.js', 'sync', '--playlist', IDS.roadTrip],
    { env: { ...process.env, ...envFor(mockPort, appPort, dataDir) }, encoding: 'utf8', timeout: 20000 },
    (err, stdout, stderr) => resolve({ status: err ? err.code ?? 1 : 0, stdout, stderr })));
  assert.equal(out.status, 0, out.stderr + out.stdout);
  assert.match(out.stdout, /re-imported \(5 tracks\)/);
  assert.match(out.stdout, /YouTube: \+1 -0/);
});
