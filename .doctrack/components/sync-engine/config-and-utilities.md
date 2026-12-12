---
feature: sync-engine
type: component
files:
  - spotify-youtube-sync/src/config.js
  - spotify-youtube-sync/src/util.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Config and Utilities

## Responsibility

`loadConfig` turns `.env` and the environment into one settings object; `util.js` holds the HTTP helper and small shared functions.

## Internal Logic

- **Config:** `ROOT` is the app folder. `.env` (or the file named by `SYNC_ENV_FILE`) is loaded with `process.loadEnvFile`. `loadConfig()` returns the port (default 8888), host `127.0.0.1`, base URL, data folder, a `spotify` block (client ID, redirect URI, scopes, accounts and API base URLs) and a `youtube` block (search provider, API key, search cap, unit budget, Google client, redirect URI, playlist privacy, API and OAuth URLs). Base URLs can be overridden only so the tests can point at mock servers.
- **`fetchJson`:** parses JSON, retries HTTP 429 and 5xx up to 4 times using `Retry-After` or exponential backoff (at most 60 s), never retries a quota error (the caller's `isQuotaError` decides what that looks like), and throws `HttpError` with `status`, `body` and `reason`.
- **Helpers:** `base64url`, `escapeHtml`, `parseYouTubeId` (bare 11-character IDs and watch, youtu.be, shorts, embed and live URLs), `pacificDate` (the date in US Pacific time, when YouTube quotas reset), `sleep`.

## Key Symbols

`loadConfig`, `ROOT`, `fetchJson`, `HttpError`, `base64url`, `escapeHtml`, `parseYouTubeId`, `pacificDate`, `sleep`
- Helpers: `env` and `num` (read a trimmed or positive numeric setting with a fallback), `short` (strip the query string from URLs in error messages)

## Relationships

- **Parent feature**: [[features/sync-engine|Sync Engine]]
- **Used by**: [[components/spotify-import/official-api-client|Official API Client]], [[components/sync-engine/youtube-account|YouTube Account]], [[components/youtube-matching/search-providers|Search Providers]], [[components/local-web-app/http-server|HTTP Server]], [[components/local-web-app/review-ui|Review UI]], [[components/local-web-app/cli|CLI]]
- **Concepts**: [[concepts/quota-budgeting|Quota Budgeting]], [[concepts/loopback-only-security|Loopback-Only Security]]
