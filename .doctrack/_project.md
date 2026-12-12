---
project: pluggedin
type: index
doctrack_version: "4.0.0"
monorepo: false
initialized: "2026-12-12"
last_updated: "2026-12-12"
files:
  - AGENTS.md
  - CLAUDE.md
  - ./README.md
  - spotify-youtube-sync/package.json
  - spotify-youtube-sync/README.md
tags:
  - doctrack/type/index
  - doctrack/status/active
  - doctrack/audience/agent
---
# pluggedin

pluggedin is a planned Plug.dj-style "listen together" app for a small group of friends: a shared room, a DJ rotation, and everyone hearing the same track at the same time, free, open source and zero cost. **The listening app isn't built yet.** The repository holds the research behind it and one proof of concept, spotify-youtube-sync: a local Node 22 app that copies Spotify playlists to YouTube one way, with a review queue for uncertain matches. It has been tested only against mock services, not real accounts.

## Layout

- **research** — the research report and eight sourced topic notes ([[references/research-report|Research Report]]).
- **spotify-youtube-sync** — the proof of concept: src (server, sync engine, matching, Spotify and YouTube clients, UI), extension (the unofficial browser extension), test, deploy (systemd units). Flat layout; not a monorepo.
- **.agents/skills/doctrack** — the doctrack Agent Skill; **.doctrack** — this vault.

## Architecture Overview

```mermaid
flowchart LR
    Ext[Session Extension] -->|ingest| Web[Local Web App]
    Web --> Engine[Sync Engine]
    Engine --> Import[Spotify Import]
    Engine --> Match[YouTube Matching]
    Engine -->|push| YT[YouTube playlists]
    Tests[Test Suite] -.-> Web
    class Ext,Web,Engine,Import,Match,Tests internal-link;
```

## Init Progress

Current phase: **complete**

| Module | Status | Components |
|--------|--------|------------|
| spotify-import | done | 2 |
| youtube-matching | done | 2 |
| sync-engine | done | 4 |
| local-web-app | done | 3 |
| session-extension | done | 3 |
| test-suite | done | 0 |

## Features

| Feature | Note | Description | Status |
|---------|------|-------------|--------|
| spotify-import | [[features/spotify-import|Spotify Import]] | Official Spotify Web API route with PKCE; track normalization | active |
| youtube-matching | [[features/youtube-matching|YouTube Matching]] | spotDL-style scoring, ISRC shortcut, three search providers | active |
| sync-engine | [[features/sync-engine|Sync Engine]] | Import, match, picks, push to YouTube, export; JSON store | active |
| local-web-app | [[features/local-web-app|Local Web App]] | 127.0.0.1-only UI and API, review queue, headless CLI | active |
| session-extension | [[features/session-extension|Session Extension]] | Unofficial MV3 extension reading the logged-in Spotify web session | active |
| test-suite | [[features/test-suite|Test Suite]] | Matcher tests, end-to-end tests against mocks, extension browser test | active |

## Cross-Cutting Knowledge

- **Concepts**: [[concepts/canonical-track-record|Canonical Track Record]], [[concepts/remembered-picks|Remembered Picks]], [[concepts/quota-budgeting|Quota Budgeting]], [[concepts/loopback-only-security|Loopback-Only Security]]
- **Decisions**: [[decisions/chose-two-spotify-read-routes|Chose Two Spotify Read Routes]], [[decisions/adapted-spotdl-matching|Adapted spotDL Matching]], [[decisions/chose-zero-dependency-node-app|Chose a Zero-Dependency Node App]], [[decisions/push-only-removes-own-items|Push Only Removes Its Own Items]]
- **Interfaces**: [[interfaces/local-http-api|Local HTTP API]], [[interfaces/session-ingest-payload|Session Ingest Payload]], [[interfaces/search-provider-contract|Search Provider Contract]], [[interfaces/export-format|Export Format]]
- **Guides**: [[guides/development|Development Guide]], [[guides/deployment|Deployment Guide]]
- **References**: [[references/readme|README Reference]], [[references/sync-readme|Sync README Reference]], [[references/research-report|Research Report Reference]]

## Core Symbol Map

- **Spotify import**: `SpotifyOfficial`, `isSpotifyQuota`, `normalizeTrack`, `trackFromPlaylistItem`, `artistsOf`, `durationOf`, `str`
- **Matching**: `classify`, `scoreCandidate`, `buildQuery`, `coreTitle`, `versionTags`, `fold`, `lcs`, `ratio`, `tokenSortRatio`, `tokenSetRatio`, `blend`, `cleanChannel`, `containsWords`, `best`, `dedupe`; `createSearch`, `searchProviderProblem`, `QuotaError`, `quotaToday`, `pruneSearchCache`, `parseIsoDuration`, `cacheGet`, `cachePut`, `decode`, `DataApiSearch`, `YtMusicSearch`, `MockSearch`
- **Sync engine**: `Sync`, `slim`, `Store`, `EMPTY`, `atomicWrite`, `YouTubeAccount`, `isYtQuota`, `loadConfig`, `env`, `num`, `fetchJson`, `HttpError`, `sleep`, `short`, `base64url`, `escapeHtml`, `parseYouTubeId`, `pacificDate`
- **Local web app**: `startServer`, `startJob`, `isExtensionOrigin`, `route`, `m`, `describe`, `readJson`, `send`, `html`, `json`, `redirect`; `layout`, `dashboard`, `playlistPage`, `trackRow`, `reviewPanel`, `messagePage`, `sourceLabel`, `badge`, `fmt`, `thumb`, `watch`; `toast`, `post`, `playlistId`, `refreshTrack`, `watchJob`
- **Session extension**: `noteAuth`, `headerFrom`, `interesting`, `contextFrom`, `accept`, `extract`, `walk`, `compact`, `inspect`, `isSpotifyHost`; `handle`, `settings`, `fromSpotifyTab`, `fromExtension`, `mergeCapture`, `status`, `spotifyGet`, `listPlaylists`, `readPlaylist`, `postToApp`, `sendPlaylists`, `sendCaptured`; `refresh`, `ask`, `say`, `el`, `$`
- **Tests**: `T`, `C`, `envFor`, `browse`, `runJob`, `vids`, `gqlTrack`, `createMock`, `b64url`, `id22`, `track`, `v`, `form`, `auth`, `page`

The CLI entry point and the extension's bridge script have no named functions.

## File Registry

| Source File | Feature | Component |
|------------|---------|-----------|
| spotify-youtube-sync/src/spotify/official.js | spotify-import | [[components/spotify-import/official-api-client|Official API Client]] |
| spotify-youtube-sync/src/spotify/normalize.js | spotify-import | [[components/spotify-import/track-normalizer|Track Normalizer]] |
| spotify-youtube-sync/src/match.js | youtube-matching | [[components/youtube-matching/match-scorer|Match Scorer]] |
| spotify-youtube-sync/src/youtube/search.js | youtube-matching | [[components/youtube-matching/search-providers|Search Providers]] |
| spotify-youtube-sync/src/sync.js | sync-engine | [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] |
| spotify-youtube-sync/src/store.js | sync-engine | [[components/sync-engine/json-store|JSON Store]] |
| spotify-youtube-sync/src/youtube/account.js | sync-engine | [[components/sync-engine/youtube-account|YouTube Account]] |
| spotify-youtube-sync/src/config.js | sync-engine | [[components/sync-engine/config-and-utilities|Config and Utilities]] |
| spotify-youtube-sync/src/util.js | sync-engine | [[components/sync-engine/config-and-utilities|Config and Utilities]] |
| spotify-youtube-sync/src/server.js | local-web-app | [[components/local-web-app/http-server|HTTP Server]] |
| spotify-youtube-sync/src/ui/render.js | local-web-app | [[components/local-web-app/review-ui|Review UI]] |
| spotify-youtube-sync/src/ui/app.js | local-web-app | [[components/local-web-app/review-ui|Review UI]] |
| spotify-youtube-sync/src/cli.js | local-web-app | [[components/local-web-app/cli|CLI]] |
| spotify-youtube-sync/extension/page-hook.js | session-extension | [[components/session-extension/page-hook-and-bridge|Page Hook and Bridge]] |
| spotify-youtube-sync/extension/bridge.js | session-extension | [[components/session-extension/page-hook-and-bridge|Page Hook and Bridge]] |
| spotify-youtube-sync/extension/background.js | session-extension | [[components/session-extension/background-worker|Background Worker]] |
| spotify-youtube-sync/extension/popup.js | session-extension | [[components/session-extension/popup|Popup]] |
| spotify-youtube-sync/test/match.test.js | test-suite | [[features/test-suite|Test Suite]] |
| spotify-youtube-sync/test/e2e.test.js | test-suite | [[features/test-suite|Test Suite]] |
| spotify-youtube-sync/test/mock-services.js | test-suite | [[features/test-suite|Test Suite]] |
