---
feature: sync-engine
type: component
files:
  - spotify-youtube-sync/src/store.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# JSON Store

## Responsibility

`Store` keeps all app state in `state.json` and the saved logins in `tokens.json`, both inside the data folder (`DATA_DIR`, default `data`, gitignored).

## Internal Logic

- **Loading:** creates the folder if needed, merges `state.json` over the empty defaults (so new keys appear in old files), and reads `tokens.json` separately.
- **Writing:** `save()` writes atomically (temporary file, then rename, mode 0600). `saveSoon()` coalesces saves during long jobs into one write after 500 ms. `saveTokens()` writes `tokens.json` and sets mode 0600 (best effort on Windows).
- **State keys:** `version`, `tracks` (track ID to [[concepts/canonical-track-record|canonical record]]), `playlists` (ID to name, owner, source, `trackIds`, snapshot and a `youtube` record), `officialPlaylists`, `matches` (track ID to match record), `picksByIsrc`, `searchCache`, `quota`, `session`.
- **Token keys:** `spotify` (access and refresh tokens, expiry, scope, user) and `google` (access and refresh tokens, expiry, channel title).

## Key Symbols

`Store`, `save`, `saveSoon`, `saveTokens`, `atomicWrite`, `EMPTY`

## Relationships

- **Parent feature**: [[features/sync-engine|Sync Engine]]
- **Used by**: every server-side component, including [[components/sync-engine/sync-orchestrator|Sync Orchestrator]], [[components/spotify-import/official-api-client|Official API Client]], [[components/sync-engine/youtube-account|YouTube Account]] and [[components/youtube-matching/search-providers|Search Providers]]
- **Decision**: [[decisions/chose-zero-dependency-node-app|Chose a Zero-Dependency Node App]] (JSON files rather than SQLite)
- **Concept**: [[concepts/loopback-only-security|Loopback-Only Security]] (token file permissions)
