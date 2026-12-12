---
feature: session-extension
type: component
files:
  - spotify-youtube-sync/extension/page-hook.js
  - spotify-youtube-sync/extension/bridge.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Page Hook and Bridge

## Responsibility

`page-hook.js` runs inside the open.spotify.com page and only observes: it notes the bearer token the web player sends and copies track data out of playlist responses the page already received. `bridge.js` relays those messages to the background worker.

## Internal Logic

- **Hooks:** wraps `window.fetch` and `XMLHttpRequest` `open`, `setRequestHeader` and `send`. It makes no requests of its own, and every hook is wrapped so it can't break the page.
- **Token:** `noteAuth` posts a `Bearer` token sent to any spotify.com host, skipping repeats.
- **Which responses:** `interesting(url)` matches the web player's GraphQL endpoint (the pathfinder API on api-partner.spotify.com) and Web API playlist items, playlist tracks and saved tracks. `contextFrom` finds the operation name and the playlist ID (from the URL, the GraphQL variables' URI, or the page path; saved tracks become `liked`). `accept` drops recommendation, suggestion, enhance, similar and radio operations and requires a playlist context, so suggested tracks never leak into a playlist.
- **Extraction:** `extract` walks the JSON (depth 60, budget of 300,000 nodes) collecting objects with a track URI and a name, plus playlist names. `compact` mirrors [[components/spotify-import/track-normalizer|Track Normalizer]].
- **Bridge:** runs in the isolated world and accepts only same-window, same-origin messages tagged `sptyt-hook`. It forwards `token` messages under 8 KB and `capture` messages with the ID cut to 40 characters, the name to 300 and at most 2,000 tracks.

```mermaid
sequenceDiagram
    participant P as Web player code
    participant H as page-hook
    participant B as bridge
    participant W as Background Worker
    P->>H: fetch or XHR with Bearer token
    H->>B: postMessage token
    B->>W: runtime message token
    P->>H: playlist response JSON
    H->>H: accept and extract tracks
    H->>B: postMessage capture
    B->>W: runtime message capture
```

## Key Symbols

`noteAuth`, `headerFrom`, `interesting`, `contextFrom`, `accept`, `extract`, `compact`, `inspect`
- Helpers: `post` (postMessage to the bridge), `isSpotifyHost`, `str`, `walk` (the JSON walker inside `extract`)
- The bridge is a single message listener with no named functions.

## Relationships

- **Parent feature**: [[features/session-extension|Session Extension]]
- **Sends to**: [[components/session-extension/background-worker|Background Worker]]
- **Concept**: [[concepts/canonical-track-record|Canonical Track Record]]
