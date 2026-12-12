// Stand-in Spotify and YouTube/Google servers for automated tests. Not used at runtime.
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';

const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const id22 = (s) => (s + 'x'.repeat(22)).slice(0, 22);

export const IDS = {
  roadTrip: id22('RoadTrip'), chill: id22('Chill'),
  hello: id22('trkHello'), stay: id22('trkStay'), stayAlt: id22('trkStayDeluxe'), bohemian: id22('trkBohemian'),
  shape: id22('trkShape'), obscure: id22('trkObscure'),
};

const track = (id, name, artists, sec, isrc) => ({
  type: 'track', id, uri: `spotify:track:${id}`, name, duration_ms: sec * 1000, explicit: false,
  artists: artists.map((n) => ({ name: n })), album: { name: `${name} (Album)` }, external_ids: isrc ? { isrc } : {},
});

export function createMock() {
  const spotifyPlaylists = {
    [IDS.roadTrip]: { name: 'Road Trip', snapshot: 's1', tracks: [
      track(IDS.hello, 'Hello', ['Adele'], 295, 'GBBKS1500214'),
      track(IDS.stay, 'Stay', ['Rihanna', 'Mikky Ekko'], 240, 'USUM71214033'),
      track(IDS.bohemian, 'Bohemian Rhapsody - Remastered 2011', ['Queen'], 354, 'GBUM71029604'),
      track(IDS.shape, 'Shape of You', ['Ed Sheeran'], 233, 'GBAHS1600463'),
      track(IDS.obscure, 'Obscure Song', ['Nobody'], 180, null),
      { type: 'episode', id: id22('ep1'), uri: `spotify:episode:${id22('ep1')}`, name: 'A podcast' },
      { ...track(id22('local1'), 'My Demo', ['Me'], 100, null), uri: 'spotify:local:Me::My+Demo:100', is_local: true },
    ] },
    [IDS.chill]: { name: 'Chill', snapshot: 'c1', legacy: true, tracks: [
      track(IDS.stayAlt, 'Stay', ['Rihanna', 'Mikky Ekko'], 240, 'USUM71214033'),
      track(IDS.hello, 'Hello', ['Adele'], 295, 'GBBKS1500214'),
    ] },
  };

  // YouTube catalog keyed by the query our matcher builds ("artist core-title").
  const v = (videoId, title, channel, sec) => ({ videoId: videoId.padEnd(11, '0').slice(0, 11), title, channel, sec });
  const ytResults = {
    'adele hello': [v('helloTopic', 'Hello', 'Adele - Topic', 295), v('helloVevo', 'Adele - Hello (Official Music Video)', 'AdeleVEVO', 367), v('helloLive', 'Adele - Hello (Live at the BBC)', 'BBC Music', 300)],
    'rihanna stay': [v('stayTopicA', 'Stay', 'Rihanna - Topic', 241), v('stayTopicB', 'Stay', 'Rihanna - Topic', 240), v('stayVevo', 'Rihanna - Stay ft. Mikky Ekko', 'RihannaVEVO', 250)],
    'queen bohemian rhapsody': [v('bohoOfficial', 'Queen – Bohemian Rhapsody (Official Video Remastered)', 'Queen Official', 359), v('bohoKaraoke', 'Bohemian Rhapsody - Karaoke Version', 'Sing King', 357)],
    'ed sheeran shape of you': [v('shapeAcoust', 'Shape of You (Acoustic)', 'Ed Sheeran - Topic', 223), v('shapeLive', 'Ed Sheeran - Shape of You (Live)', 'Ed Sheeran', 250), v('shapeSlow', 'Shape Of You (Slowed + Reverb)', 'chill vibes', 260)],
    'shape of you official audio': [v('shapeAudio', 'Ed Sheeran - Shape of You (Official Audio)', 'Ed Sheeran', 234)],
    'nobody obscure song': [],
  };
  const byId = Object.fromEntries(Object.values(ytResults).flat().map((x) => [x.videoId, x]));

  const pendingCodes = new Map();
  const ytPlaylists = {};
  const counters = { search: 0, ytInserts: 0, ytDeletes: 0, spotifyCalls: 0 };
  const validSpotifyTokens = new Set();
  const validGoogleTokens = new Set();

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://mock');
    const p = url.pathname;
    const body = await new Promise((r) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => r(d)); });
    const json = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(data == null ? '' : JSON.stringify(data)); };
    const form = () => Object.fromEntries(new URLSearchParams(body));
    const auth = () => (req.headers.authorization || '').replace(/^Bearer /, '');

    // ---- Spotify accounts ----
    if (p === '/spotify-accounts/authorize') {
      const code = b64url(randomBytes(8));
      pendingCodes.set(code, { challenge: url.searchParams.get('code_challenge'), redirect: url.searchParams.get('redirect_uri'), client: url.searchParams.get('client_id') });
      res.writeHead(302, { Location: `${url.searchParams.get('redirect_uri')}?code=${code}&state=${url.searchParams.get('state')}` });
      return res.end();
    }
    if (p === '/spotify-accounts/api/token' && req.method === 'POST') {
      const f = form();
      if (f.grant_type === 'authorization_code') {
        const pc = pendingCodes.get(f.code);
        pendingCodes.delete(f.code);
        if (!pc || pc.redirect !== f.redirect_uri || b64url(createHash('sha256').update(f.code_verifier || '').digest()) !== pc.challenge) return json(400, { error: 'invalid_grant' });
      } else if (f.grant_type !== 'refresh_token' || f.refresh_token !== 'sp-refresh') return json(400, { error: 'invalid_grant' });
      const at = `sp-access-${randomBytes(4).toString('hex')}`;
      validSpotifyTokens.add(at);
      return json(200, { access_token: at, token_type: 'Bearer', expires_in: 3600, refresh_token: 'sp-refresh', scope: 'playlist-read-private' });
    }

    // ---- Spotify Web API ----
    if (p.startsWith('/v1/')) {
      counters.spotifyCalls++;
      if (!validSpotifyTokens.has(auth())) return json(401, { error: { status: 401, message: 'Invalid access token' } });
      const limit = Number(url.searchParams.get('limit') || 20);
      const offset = Number(url.searchParams.get('offset') || 0);
      const page = (items, base) => ({ items: items.slice(offset, offset + limit), total: items.length, next: offset + limit < items.length ? `${base}?limit=${limit}&offset=${offset + limit}` : null });
      if (p === '/v1/me') return json(200, { id: 'liam', display_name: 'Liam', product: 'premium' });
      if (p === '/v1/me/playlists') {
        const all = Object.entries(spotifyPlaylists).map(([id, pl]) => ({ id, name: pl.name, owner: { id: 'liam', display_name: 'Liam' }, snapshot_id: pl.snapshot, items: { total: pl.tracks.length } }));
        return json(200, page(all, '/v1/me/playlists'));
      }
      if (p === '/v1/me/tracks') return json(200, page([{ track: spotifyPlaylists[IDS.roadTrip].tracks[0] }], '/v1/me/tracks'));
      let m;
      if ((m = p.match(/^\/v1\/playlists\/(\w+)$/))) {
        const pl = spotifyPlaylists[m[1]];
        return pl ? json(200, { name: pl.name, owner: { id: 'liam', display_name: 'Liam' }, snapshot_id: pl.snapshot }) : json(404, { error: { message: 'Not found' } });
      }
      if ((m = p.match(/^\/v1\/playlists\/(\w+)\/(items|tracks)$/))) {
        const pl = spotifyPlaylists[m[1]];
        if (!pl) return json(404, { error: { message: 'Not found' } });
        if (m[2] === 'items' && pl.legacy) return json(404, { error: { message: 'Not found' } }); // exercise the /tracks fallback
        const items = pl.tracks.map((t) => (m[2] === 'items' ? { added_at: 'x', item: t } : { added_at: 'x', track: t }));
        return json(200, page(items, `/v1/playlists/${m[1]}/${m[2]}`));
      }
      return json(404, { error: { message: 'Not found' } });
    }

    // ---- Google OAuth ----
    if (p === '/google/auth') {
      const code = b64url(randomBytes(8));
      pendingCodes.set(code, { challenge: url.searchParams.get('code_challenge'), redirect: url.searchParams.get('redirect_uri') });
      res.writeHead(302, { Location: `${url.searchParams.get('redirect_uri')}?code=${code}&state=${url.searchParams.get('state')}&scope=youtube` });
      return res.end();
    }
    if (p === '/google/token' && req.method === 'POST') {
      const f = form();
      if (f.client_secret !== 'gsecret') return json(401, { error: 'invalid_client' });
      if (f.grant_type === 'authorization_code') {
        const pc = pendingCodes.get(f.code);
        pendingCodes.delete(f.code);
        if (!pc || b64url(createHash('sha256').update(f.code_verifier || '').digest()) !== pc.challenge) return json(400, { error: 'invalid_grant' });
      } else if (f.refresh_token !== 'g-refresh') return json(400, { error: 'invalid_grant' });
      const at = `g-access-${randomBytes(4).toString('hex')}`;
      validGoogleTokens.add(at);
      return json(200, { access_token: at, expires_in: 3599, refresh_token: 'g-refresh', token_type: 'Bearer' });
    }

    // ---- YouTube Data API ----
    if (p.startsWith('/youtube/v3/')) {
      const keyOk = url.searchParams.get('key') === 'yt-key' || validGoogleTokens.has(auth());
      if (!keyOk) return json(403, { error: { code: 403, message: 'forbidden', errors: [{ reason: 'forbidden' }] } });
      const r = p.slice('/youtube/v3'.length);
      if (r === '/search') {
        counters.search++;
        const q = url.searchParams.get('q').toLowerCase();
        const items = (ytResults[q] || []).map((x) => ({ id: { kind: 'youtube#video', videoId: x.videoId }, snippet: { title: x.title, channelTitle: x.channel } }));
        return json(200, { items });
      }
      if (r === '/videos') {
        const items = url.searchParams.get('id').split(',').map((id) => byId[id]).filter(Boolean).map((x) => ({
          id: x.videoId, snippet: { title: x.title, channelTitle: x.channel },
          contentDetails: { duration: `PT${Math.floor(x.sec / 60)}M${x.sec % 60}S` }, status: { embeddable: true },
        }));
        return json(200, { items });
      }
      if (r === '/channels') return json(200, { items: [{ snippet: { title: 'Liam on YouTube' } }] });
      if (r === '/playlists' && req.method === 'POST') {
        const id = `PL${randomBytes(6).toString('hex')}`;
        ytPlaylists[id] = { snippet: JSON.parse(body).snippet, items: [] };
        return json(200, { id });
      }
      if (r === '/playlistItems' && req.method === 'GET') {
        const pl = ytPlaylists[url.searchParams.get('playlistId')];
        if (!pl) return json(404, { error: { code: 404, message: 'playlistNotFound', errors: [{ reason: 'playlistNotFound' }] } });
        return json(200, { items: pl.items.map((it) => ({ id: it.id, snippet: { resourceId: { videoId: it.videoId } } })) });
      }
      if (r === '/playlistItems' && req.method === 'POST') {
        const s = JSON.parse(body).snippet;
        const pl = ytPlaylists[s.playlistId];
        if (!byId[s.resourceId.videoId] && !/^manual/.test(s.resourceId.videoId)) return json(404, { error: { code: 404, message: 'videoNotFound', errors: [{ reason: 'videoNotFound' }] } });
        const item = { id: `PLI${randomBytes(5).toString('hex')}`, videoId: s.resourceId.videoId };
        pl.items.push(item);
        counters.ytInserts++;
        return json(200, { id: item.id });
      }
      if (r === '/playlistItems' && req.method === 'DELETE') {
        for (const pl of Object.values(ytPlaylists)) pl.items = pl.items.filter((it) => it.id !== url.searchParams.get('id'));
        counters.ytDeletes++;
        res.writeHead(204); return res.end();
      }
    }
    json(404, { error: 'mock: no route ' + p });
  });

  return {
    server, spotifyPlaylists, ytPlaylists, counters, ytResults,
    listen: () => new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))),
    close: () => new Promise((r) => server.close(r)),
  };
}
