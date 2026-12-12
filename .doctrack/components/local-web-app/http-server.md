---
feature: local-web-app
type: component
files:
  - spotify-youtube-sync/src/server.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# HTTP Server

## Responsibility

`startServer` serves the UI, the login callbacks and the JSON API on `127.0.0.1` only, and runs long operations as background jobs.

## Internal Logic

- **Gates on every request**, in order (see [[concepts/loopback-only-security|Loopback-Only Security]]): the `Host` header must be `127.0.0.1:PORT` or `localhost:PORT` (else 421); `chrome-extension://` and `moz-extension://` origins get CORS headers and preflight answers; any non-GET request with an `Origin` must come from the app itself or an extension (else 403) and must send `application/json` (else 415). Bodies are capped at 20 MB. HTML responses carry a strict Content-Security-Policy that allows YouTube thumbnails and embeds only.
- **Jobs:** `startJob(playlistId, label, fn)` allows one running job per playlist and returns the running one if asked again. A job has `id`, `status` (`running`, `done`, `paused`, `error`), `done`, `total`, `stats`, `message` and `result`; the UI polls it. `describe` writes the summary message for import, match and push.
- **Routes:** listed in [[interfaces/local-http-api|Local HTTP API]]. A manual re-search never auto-accepts: if `classify` says `auto`, the route resets the track to review so the owner chooses.
- **Errors:** page requests get an HTML error page; API requests get `{error}` with status 500.

## Key Symbols

`startServer`, `startJob`, `route`, `describe`, `readJson`, `send`, `html`, `json`, `redirect`, `MAX_BODY`, `STATIC`, `isExtensionOrigin`, `m` (route regex matcher)

## Relationships

- **Parent feature**: [[features/local-web-app|Local Web App]]
- **Implements**: [[interfaces/local-http-api|Local HTTP API]], [[interfaces/session-ingest-payload|Session Ingest Payload]] (receiving side)
- **Uses**: [[components/sync-engine/sync-orchestrator|Sync Orchestrator]], [[components/spotify-import/official-api-client|Official API Client]], [[components/sync-engine/youtube-account|YouTube Account]], [[components/youtube-matching/search-providers|Search Providers]], [[components/local-web-app/review-ui|Review UI]]
- **Called by**: [[components/local-web-app/cli|CLI]] (`serve`)
