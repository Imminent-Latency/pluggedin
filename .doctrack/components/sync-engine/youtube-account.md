---
feature: sync-engine
type: component
files:
  - spotify-youtube-sync/src/youtube/account.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# YouTube Account

## Responsibility

`YouTubeAccount` connects the owner's YouTube account through Google OAuth and makes the playlist writes the push step needs, without going over a daily quota budget.

## Internal Logic

- **Login:** the installed-app loopback flow for a "Desktop app" OAuth client: PKCE plus the client secret, scope `youtube`, `access_type=offline`, `prompt=consent`. The callback checks `state` (10-minute limit), saves tokens and stores the owner's channel title.
- **Tokens:** refreshed when less than 60 s remain. Google's `invalid_grant` turns into a message explaining that apps in Testing mode get refresh tokens that expire after 7 days.
- **Budget:** `#api(method, path, params, body, units)` refuses a call that would take today's units past `YT_DAILY_UNIT_BUDGET` (default 9,000 of Google's 10,000), counts units in the shared Pacific-day counters, and turns a 403 quota error into `QuotaError`.
- **Calls and costs:** `createPlaylist` 50 units (privacy from `YT_PLAYLIST_PRIVACY`, default private), `listPlaylistItems` 1 unit per page of 50, `addItem` 50, `removeItem` 50.

## Key Symbols

`YouTubeAccount`, `authorizeUrl`, `handleCallback`, `accessToken`, `createPlaylist`, `listPlaylistItems`, `addItem`, `removeItem`, `disconnect`, `isYtQuota`, `SCOPE`

## Relationships

- **Parent feature**: [[features/sync-engine|Sync Engine]]
- **Used by**: [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] (`pushPlaylist`), [[components/youtube-matching/search-providers|Search Providers]] (OAuth token for Data API search without a key), [[components/local-web-app/http-server|HTTP Server]] (login routes)
- **Concepts**: [[concepts/quota-budgeting|Quota Budgeting]], [[concepts/loopback-only-security|Loopback-Only Security]]
