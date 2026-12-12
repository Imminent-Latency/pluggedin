// A small JSON-file store. Fine for a few thousand tracks; swap for SQLite later if needed.
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, chmodSync } from 'node:fs';
import { join } from 'node:path';

const EMPTY = () => ({
  version: 1,
  tracks: {},          // spotifyTrackId -> canonical track
  playlists: {},       // spotifyPlaylistId -> { id, name, owner, source, trackIds, ... youtube }
  officialPlaylists: [], // last listing from the official API (id, name, owner, total)
  matches: {},         // spotifyTrackId -> match record
  picksByIsrc: {},     // isrc -> { videoId, title, channel, durationSec } (your picks, reused across releases)
  searchCache: {},     // provider|query -> { at, results }
  quota: {},           // { date, searches, units }
  session: {},         // last ingest from the browser extension
});

export class Store {
  constructor(dataDir) {
    this.dir = dataDir;
    mkdirSync(dataDir, { recursive: true });
    this.statePath = join(dataDir, 'state.json');
    this.tokenPath = join(dataDir, 'tokens.json');
    this.state = existsSync(this.statePath) ? { ...EMPTY(), ...JSON.parse(readFileSync(this.statePath, 'utf8')) } : EMPTY();
    this.tokens = existsSync(this.tokenPath) ? JSON.parse(readFileSync(this.tokenPath, 'utf8')) : {};
    this._timer = null;
  }

  save() {
    atomicWrite(this.statePath, JSON.stringify(this.state, null, 1));
  }

  /** Coalesces frequent saves during long jobs. */
  saveSoon() {
    if (this._timer) return;
    this._timer = setTimeout(() => { this._timer = null; this.save(); }, 500);
  }

  saveTokens() {
    atomicWrite(this.tokenPath, JSON.stringify(this.tokens, null, 1));
    try { chmodSync(this.tokenPath, 0o600); } catch { /* best effort on Windows */ }
  }
}

function atomicWrite(path, text) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, text, { mode: 0o600 });
  renameSync(tmp, path);
}
