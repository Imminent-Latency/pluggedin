---
feature: session-extension
type: component
files:
  - spotify-youtube-sync/extension/background.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Background Worker

## Responsibility

Keeps the captured session token and passive captures in memory-only storage, reads playlists from the Spotify Web API with the token (path A), and sends track lists to the local app.

## Internal Logic

- **Storage:** the token and captures live in `storage.session`, which is held in memory and cleared when the browser closes. Settings (`serverUrl`, default `http://127.0.0.1:8888`, and `apiBase`) live in `storage.local`. The token goes only to Spotify, never to the local app.
- **Who may ask:** `token` and `capture` messages are accepted only from open.spotify.com tabs (`fromSpotifyTab`). Everything else must come from the extension's own pages (`fromExtension`: same extension ID and a sender URL under the extension's base URL), so a web page can't drive it.
- **Requests handled:** `status`, `listPlaylists`, `sendPlaylists`, `sendCaptured`, `clearCaptured`, `saveSettings` (which only accepts `http://127.0.0.1:PORT`).
- **Captures:** `mergeCapture` adds unseen track URIs per playlist, up to 10,000.
- **Reading (path A):** `spotifyGet` retries 429 up to 3 times using `Retry-After` and tells the owner to reload the Spotify tab on 401. `pages` uses limit 50 with 200 ms between pages. `readPlaylist` tries playlist items first and falls back to the older tracks endpoint on 404; Liked Songs come from saved tracks.
- **Sending:** `postToApp` posts the [[interfaces/session-ingest-payload|Session Ingest Payload]] to the local app's ingest route and reports when the app isn't running.

## Key Symbols

`handle`, `fromSpotifyTab`, `fromExtension`, `settings`, `mergeCapture`, `status`, `spotifyGet`, `pages`, `compact`, `listPlaylists`, `readPlaylist`, `postToApp`, `sendPlaylists`, `sendCaptured`, `sleep`, `str`

## Relationships

- **Parent feature**: [[features/session-extension|Session Extension]]
- **Receives from**: [[components/session-extension/page-hook-and-bridge|Page Hook and Bridge]], [[components/session-extension/popup|Popup]]
- **Sends to**: [[components/local-web-app/http-server|HTTP Server]]
- **Concepts**: [[concepts/loopback-only-security|Loopback-Only Security]], [[concepts/canonical-track-record|Canonical Track Record]]
