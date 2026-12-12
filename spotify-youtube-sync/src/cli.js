#!/usr/bin/env node
// Usage:
//   node src/cli.js serve                 start the local UI (default)
//   node src/cli.js sync [--all|--playlist ID ...] [--no-push]
//                                         headless run for cron/systemd: re-import changed playlists (official route),
//                                         match new tracks, push to YouTube. Ambiguous tracks wait for you in the UI.
//   node src/cli.js status                print what's imported and what needs review
import { loadConfig } from './config.js';
import { Store } from './store.js';
import { SpotifyOfficial } from './spotify/official.js';
import { YouTubeAccount } from './youtube/account.js';
import { createSearch, searchProviderProblem, pruneSearchCache } from './youtube/search.js';
import { Sync } from './sync.js';
import { startServer } from './server.js';

const cfg = loadConfig();
const store = new Store(cfg.dataDir);
pruneSearchCache(store);
const spotify = new SpotifyOfficial(cfg, store);
const youtube = new YouTubeAccount(cfg, store);
const search = createSearch(cfg, store, youtube);
const sync = new Sync({ store, spotify, search, youtube });

const [cmd = 'serve', ...args] = process.argv.slice(2);

if (cmd === 'serve') {
  await startServer({ cfg, store, spotify, youtube, search, sync });
  console.log(`\n  Spotify → YouTube sync is running at ${cfg.baseUrl}\n  (only reachable from this computer; Ctrl+C to stop)\n`);
  const problem = searchProviderProblem(cfg, youtube);
  if (problem) console.log(`  Note: ${problem}\n`);
} else if (cmd === 'status') {
  for (const pl of Object.values(store.state.playlists)) {
    const c = sync.summary(pl.id);
    console.log(`${pl.name} [${pl.id}] (${pl.source}): ${c.total} tracks, ${c.auto + c.picked} matched, ${c.review} need review, ${c.unmatched} not matched yet${pl.youtube?.playlistId ? `, YouTube ${pl.youtube.playlistId}` : ''}`);
  }
  if (!Object.keys(store.state.playlists).length) console.log('Nothing imported yet. Run "npm start" and open the UI.');
} else if (cmd === 'sync') {
  const push = !args.includes('--no-push');
  const ids = [];
  for (let i = 0; i < args.length; i++) if (args[i] === '--playlist') ids.push(args[++i]);
  const targets = ids.length ? ids : Object.keys(store.state.playlists);
  const problem = searchProviderProblem(cfg, youtube);
  if (problem) { console.error(problem); process.exit(2); }
  let failures = 0;
  for (const id of targets) {
    const pl = store.state.playlists[id];
    const label = pl?.name || id;
    try {
      if (pl?.source?.startsWith('session')) {
        console.log(`- ${label}: came from the browser extension; re-send it from the extension to pick up changes. Matching/pushing what's stored.`);
      } else if (spotify.connected && (await sync.officialChanged(id))) {
        const r = await sync.importOfficial(id);
        console.log(`- ${label}: re-imported (${r.playlist.trackIds.length} tracks)`);
      } else if (!pl) {
        console.log(`- ${id}: not imported and Spotify not connected; skipping`); continue;
      }
      const mr = await sync.matchPlaylist(id);
      console.log(`  matched: ${mr.auto} auto, ${mr.review} need review${mr.paused ? ` (paused: ${mr.reason})` : ''}`);
      if (push && youtube.connected) {
        const pr = await sync.pushPlaylist(id);
        console.log(`  YouTube: +${pr.added} -${pr.removed}${pr.paused ? ` (paused: ${pr.reason})` : ''}`);
      }
      const c = sync.summary(id);
      if (c.review) console.log(`  ${c.review} track(s) wait for your pick in the UI`);
    } catch (e) {
      failures++;
      console.error(`  ${label}: ${e.message}`);
    }
  }
  store.save();
  process.exit(failures ? 1 : 0);
} else {
  console.error(`Unknown command "${cmd}". Use serve, sync or status.`);
  process.exit(2);
}
