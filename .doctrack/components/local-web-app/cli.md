---
feature: local-web-app
type: component
files:
  - spotify-youtube-sync/src/cli.js
  - spotify-youtube-sync/deploy/spotify-youtube-sync.service
  - spotify-youtube-sync/deploy/spotify-youtube-sync.timer
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# CLI

## Responsibility

`cli.js` is the single entry point. It builds the object graph and either serves the UI, runs a headless sync, or prints a status summary.

## Internal Logic

- **Wiring:** `loadConfig` → `Store` (and `pruneSearchCache`) → `SpotifyOfficial`, `YouTubeAccount`, `createSearch` → `Sync`.
- **`serve`** (default, `npm start`): starts the [[components/local-web-app/http-server|HTTP Server]] and prints a note if no search provider is set.
- **`sync [--playlist ID ...] [--no-push]`** (`npm run sync`): exits with code 2 if search isn't configured. For each stored playlist (or the given IDs): playlists from the extension are matched and pushed as stored, with a note to re-send them for changes; official ones are re-imported when their snapshot changed and Spotify is connected. Then it matches, pushes when YouTube is connected, and prints how many tracks wait for review. Exits with code 1 if any playlist failed. The usage comment mentions `--all`, but it isn't parsed: every stored playlist is the default.
- **`status`** (`npm run status`): one line per playlist with matched, review and unmatched counts.
- **Unattended runs:** the service unit runs `node src/cli.js sync` once; the timer starts it 10 minutes after boot and then every 6 hours, with up to 15 minutes of random delay, catching up missed runs. Only the official route works unattended.

## Key Symbols

`loadConfig`, `Store`, `SpotifyOfficial`, `YouTubeAccount`, `createSearch`, `Sync`, `startServer`, `pruneSearchCache`, `searchProviderProblem`

## Relationships

- **Parent feature**: [[features/local-web-app|Local Web App]]
- **Uses**: [[components/sync-engine/sync-orchestrator|Sync Orchestrator]], [[components/sync-engine/config-and-utilities|Config and Utilities]], [[components/sync-engine/json-store|JSON Store]]
- **Guide**: [[guides/deployment|Deployment Guide]]
