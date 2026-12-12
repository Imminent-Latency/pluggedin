---
feature: sync-engine
type: feature
doctrack_version: "4.0.0"
files:
  - spotify-youtube-sync/src/sync.js
  - spotify-youtube-sync/src/store.js
  - spotify-youtube-sync/src/youtube/account.js
  - spotify-youtube-sync/src/config.js
  - spotify-youtube-sync/src/util.js
  - spotify-youtube-sync/package.json
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/feature
  - doctrack/status/active
  - doctrack/audience/agent
---
# Sync Engine

## Purpose

Holds the app's state and runs the pipeline: import a playlist (either route), match each track, record the owner's picks, push the matched videos to a YouTube playlist, and export the result for the future listening lobby. State lives in two JSON files in the gitignored data folder. Nothing leaves the computer except calls to Spotify, YouTube and Google.

## Architecture

```mermaid
flowchart TD
    Import[importOfficial or ingestSession] --> Store[JSON Store]
    Store --> Match[matchPlaylist]
    Match --> Review[pick, skip, unpick]
    Review --> Store
    Store --> Push[pushPlaylist]
    Push --> YT[YouTube Account]
    Store --> Export[exportPlaylist]
    class Store,YT internal-link;
```

## Components

- [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] — the `Sync` class: import, matching, picks, push and export.
- [[components/sync-engine/json-store|JSON Store]] — `state.json` and `tokens.json` with atomic writes.
- [[components/sync-engine/youtube-account|YouTube Account]] — Google OAuth and YouTube playlist writes under a daily unit budget.
- [[components/sync-engine/config-and-utilities|Config and Utilities]] — `.env` loading, `fetchJson` with retries, and small helpers.

## Key Files

- `spotify-youtube-sync/src/sync.js` — `Sync`
- `spotify-youtube-sync/src/store.js` — `Store`
- `spotify-youtube-sync/src/youtube/account.js` — `YouTubeAccount`
- `spotify-youtube-sync/src/config.js` — `loadConfig`, `ROOT`
- `spotify-youtube-sync/src/util.js` — `fetchJson`, `HttpError`, `parseYouTubeId`, `pacificDate`
- `spotify-youtube-sync/package.json` — Node 22 or newer, ESM, scripts `start`, `sync`, `status`, `test`; youtubei.js is the only (optional) dependency

## Dependencies

- **Internal**: [[features/spotify-import|Spotify Import]], [[features/youtube-matching|YouTube Matching]]; driven by [[features/local-web-app|Local Web App]] and its CLI.
- **Concepts**: [[concepts/remembered-picks|Remembered Picks]], [[concepts/quota-budgeting|Quota Budgeting]], [[concepts/canonical-track-record|Canonical Track Record]]
- **Decisions**: [[decisions/push-only-removes-own-items|Push Only Removes Its Own Items]], [[decisions/chose-zero-dependency-node-app|Chose a Zero-Dependency Node App]]
- **Interfaces**: [[interfaces/session-ingest-payload|Session Ingest Payload]], [[interfaces/export-format|Export Format]]

## API Surface

- `Sync`: `importOfficial`, `officialChanged`, `ingestSession`, `matchTrack`, `matchPlaylist`, `pick`, `skip`, `unpick`, `summary`, `desiredVideoIds`, `pushPlaylist`, `exportPlaylist`
- `Store`: `state`, `tokens`, `save`, `saveSoon`, `saveTokens`
- `YouTubeAccount`: `authorizeUrl`, `handleCallback`, `accessToken`, `createPlaylist`, `listPlaylistItems`, `addItem`, `removeItem`, `disconnect`
- Internal helpers: `slim` (trims stored candidates), `EMPTY` and `atomicWrite` (store), `isYtQuota`, `num`, `sleep`, `short`, `base64url`, `escapeHtml`
