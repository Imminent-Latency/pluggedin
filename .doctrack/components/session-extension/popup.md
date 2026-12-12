---
feature: session-extension
type: component
files:
  - spotify-youtube-sync/extension/popup.js
  - spotify-youtube-sync/extension/popup.html
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Popup

## Responsibility

The extension's only UI: shows whether the local app is reachable and whether a Spotify session has been seen, lets the owner tick playlists to send (path A), send or clear passive captures (path B), and change the local app's address.

## Internal Logic

- `refresh()` asks the worker for `status` and draws the server and token lines and the captured playlists, each with Send and Clear buttons (`sendCaptured`, `clearCaptured`).
- The list button asks for `listPlaylists` and shows a checkbox per playlist; the send button posts the ticked ones with `sendPlaylists` and reports how many tracks the app imported.
- The save button sends `saveSettings` with the server URL.
- `ask()` wraps `runtime.sendMessage` and turns an `{error}` reply into an exception.

## Key Symbols

`refresh`, `ask`, `el` (element builder), `say` (status line), `$` (getElementById)

## Relationships

- **Parent feature**: [[features/session-extension|Session Extension]]
- **Talks to**: [[components/session-extension/background-worker|Background Worker]]
