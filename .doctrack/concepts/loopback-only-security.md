---
type: concept
related_features:
  - local-web-app
  - session-extension
  - sync-engine
  - spotify-import
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/concept
  - doctrack/status/active
  - doctrack/audience/agent
---
# Loopback-Only Security

## What it is

The app holds the owner's Spotify and Google refresh tokens, so it's built to be reachable only from the owner's own computer, and to refuse requests that other web pages could forge:

- **Bound to 127.0.0.1.** The server never listens on other interfaces. To use it on a remote box, tunnel the port over SSH. Both OAuth redirect URIs use 127.0.0.1, which Spotify now requires.
- **Host check** against DNS rebinding: only `127.0.0.1:PORT` and `localhost:PORT` are served (else 421).
- **Origin check** against cross-site requests: non-GET requests with an Origin must come from the app or a browser extension (else 403), and must be JSON (else 415), which a plain HTML form can't send.
- **CORS** headers only for `chrome-extension://` and `moz-extension://` origins.
- **Output escaping and CSP:** every dynamic value in HTML is escaped; pages forbid inline scripts and styles, and allow only YouTube thumbnails and embeds from outside.
- **Secrets at rest:** tokens live in `tokens.json` with mode 0600 inside the gitignored data folder; `.env` is gitignored too. Login `state` values expire after 10 minutes.
- **Extension:** the Spotify session token stays in memory-only extension storage and is sent only to Spotify, never to the local app. Only open.spotify.com tabs may hand it tokens and captures; only the extension's own pages may trigger reads or sends; the app address must be `http://127.0.0.1:PORT`.

## Where it appears

```mermaid
graph LR
    L[Loopback-Only Security] --> HS[HTTP Server]
    L --> UI[Review UI]
    L --> JS[JSON Store]
    L --> BW[Background Worker]
    L --> PH[Page Hook and Bridge]
    class L,HS,UI,JS,BW,PH internal-link;
```

- [[components/local-web-app/http-server|HTTP Server]] — host, origin and content-type gates, CSP
- [[components/local-web-app/review-ui|Review UI]] — escaping, no inline styles
- [[components/sync-engine/json-store|JSON Store]] — 0600 files
- [[components/session-extension/background-worker|Background Worker]] and [[components/session-extension/page-hook-and-bridge|Page Hook and Bridge]] — sender checks and memory-only token storage

The end-to-end suite checks these gates ([[features/test-suite|Test Suite]]).

## Key decisions

- [[decisions/chose-two-spotify-read-routes|Chose Two Spotify Read Routes]] — the extension never signs in for the owner; it reuses a session they opened themselves.
