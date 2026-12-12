---
feature: session-extension
type: feature
doctrack_version: "4.0.0"
files:
  - spotify-youtube-sync/extension/manifest.json
  - spotify-youtube-sync/extension/page-hook.js
  - spotify-youtube-sync/extension/bridge.js
  - spotify-youtube-sync/extension/background.js
  - spotify-youtube-sync/extension/popup.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/feature
  - doctrack/status/active
  - doctrack/audience/agent
---
# Session Extension

## Purpose

The **unofficial route** for reading Spotify. It's a Manifest V3 extension for Chrome and Firefox 128+ that reads the owner's own playlists through their logged-in open.spotify.com session and posts them to the local app. This is against Spotify's terms; the owner chose to include it knowingly (see [[decisions/chose-two-spotify-read-routes|Chose Two Spotify Read Routes]]). It never signs in on its own and never stores the session token on disk.

It has two paths:

- **Path A, session API:** the background worker reuses the bearer token the web player already sends and reads playlists from the Spotify Web API (sent with `via: session-api`).
- **Path B, passive capture:** the page hook copies tracks out of playlist responses the page has already loaded while the owner scrolls (sent with `via: passive`).

## Architecture

```mermaid
flowchart LR
    Page[open.spotify.com page] --> Hook[Page Hook and Bridge]
    Hook -->|token and captures| BG[Background Worker]
    Popup[Popup] -->|list, send, clear, settings| BG
    BG -->|path A reads| API[Spotify Web API]
    BG -->|POST ingest| App[Local Web App]
    class Hook,BG,Popup,App internal-link;
```

## Components

- [[components/session-extension/page-hook-and-bridge|Page Hook and Bridge]] — observes the page's own requests; relays the token and captured tracks.
- [[components/session-extension/background-worker|Background Worker]] — holds the token in memory-only storage, reads playlists, posts to the local app.
- [[components/session-extension/popup|Popup]] — status, playlist picker and settings.

## Key Files

- `spotify-youtube-sync/extension/manifest.json` — MV3; permission `storage`; hosts open.spotify.com, api.spotify.com and 127.0.0.1; the hook runs in the page's MAIN world at `document_start`
- `spotify-youtube-sync/extension/page-hook.js`, `spotify-youtube-sync/extension/bridge.js` — content scripts
- `spotify-youtube-sync/extension/background.js` — service worker (event page on Firefox)
- `spotify-youtube-sync/extension/popup.js` — popup logic (with its HTML and CSS)

## Dependencies

- **Internal**: posts to [[features/local-web-app|Local Web App]], which hands the payload to [[features/sync-engine|Sync Engine]] (`ingestSession`)
- **Concepts**: [[concepts/canonical-track-record|Canonical Track Record]], [[concepts/loopback-only-security|Loopback-Only Security]]
- **Interfaces**: [[interfaces/session-ingest-payload|Session Ingest Payload]]

## Key Symbols

- Page hook: `noteAuth`, `headerFrom`, `isSpotifyHost`, `interesting`, `contextFrom`, `accept`, `extract`, `walk`, `compact`, `inspect`, `str`
- Background: `handle`, `fromSpotifyTab`, `fromExtension`, `mergeCapture`, `spotifyGet`, `listPlaylists`, `readPlaylist`, `sendPlaylists`, `sendCaptured`, `postToApp`, `compact`, `sleep`, `str`
- Popup: `refresh`, `ask`, `say`, `el`, `$`

## Limits

- Playlists from the extension can't be refreshed by the headless sync; the owner re-sends them.
- It depends on how Spotify's web player makes requests today and can break when that changes.
- Not yet tried against the real open.spotify.com; tested only on a fake page in Chromium.
