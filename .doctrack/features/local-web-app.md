---
feature: local-web-app
type: feature
doctrack_version: "4.0.0"
files:
  - spotify-youtube-sync/src/server.js
  - spotify-youtube-sync/src/ui/render.js
  - spotify-youtube-sync/src/ui/app.js
  - spotify-youtube-sync/src/cli.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/feature
  - doctrack/status/active
  - doctrack/audience/agent
---
# Local Web App

## Purpose

The owner's control panel at `http://127.0.0.1:8888`, reachable only from the same computer. From it the owner connects Spotify and YouTube, imports playlists, runs match and push jobs, reviews uncertain matches and downloads exports. The same object graph also runs headless from the CLI, for a systemd timer on an always-on box.

## Architecture

```mermaid
flowchart TD
    Browser[Browser on the same computer] --> Server[HTTP Server]
    Extension[Session Extension] -->|status and ingest| Server
    Server --> UI[Review UI]
    Server -->|jobs| Engine[Sync Engine]
    Timer[systemd timer] --> CLI[CLI]
    CLI --> Engine
    class Server,UI,CLI,Extension,Engine internal-link;
```

## Components

- [[components/local-web-app/http-server|HTTP Server]] — routes, background jobs and the local-only security checks.
- [[components/local-web-app/review-ui|Review UI]] — server-rendered pages plus a small client script for jobs and the review queue.
- [[components/local-web-app/cli|CLI]] — `serve`, `sync` and `status`, plus the example systemd units.

## Key Files

- `spotify-youtube-sync/src/server.js` — `startServer`
- `spotify-youtube-sync/src/ui/render.js` — `dashboard`, `playlistPage`, `trackRow`, `messagePage`
- `spotify-youtube-sync/src/ui/app.js` — click and form handlers, job polling
- `spotify-youtube-sync/src/cli.js` — entry point for `npm start`, `npm run sync` and `npm run status`
- The stylesheet lives next to the scripts in the ui folder; the systemd units are in the deploy folder.

## Dependencies

- **Internal**: [[features/sync-engine|Sync Engine]], [[features/spotify-import|Spotify Import]], [[features/youtube-matching|YouTube Matching]]
- **Concepts**: [[concepts/loopback-only-security|Loopback-Only Security]], [[concepts/remembered-picks|Remembered Picks]]
- **Interfaces**: [[interfaces/local-http-api|Local HTTP API]], [[interfaces/export-format|Export Format]]

## API Surface

See [[interfaces/local-http-api|Local HTTP API]] for every route.

- Server internals: `startServer`, `startJob`, `isExtensionOrigin`, `m`, `describe`, `readJson`, `send`, `html`, `json`, `redirect`
- Rendering: `layout`, `sourceLabel`, `badge`, `reviewPanel`, `fmt`, `thumb`, `watch`
- Client script: `toast`, `post`, `playlistId`, `refreshTrack`, `watchJob`

 CLI: `node src/cli.js serve | sync [--playlist ID ...] [--no-push] | status`.
