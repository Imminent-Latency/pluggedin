---
feature: spotify-import
type: component
files:
  - spotify-youtube-sync/src/spotify/official.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Official API Client

## Responsibility

`SpotifyOfficial` signs the owner in to their own Spotify developer app with Authorization Code and PKCE, then reads their playlists and Liked Songs through the Web API.

## Internal Logic

- **Login:** `authorizeUrl()` makes a 64-byte verifier, its S256 challenge and a random `state`, and keeps `{verifier, at}` in the module-level `pending` map. Scopes: `playlist-read-private`, `playlist-read-collaborative`, `user-library-read`.
- **Callback:** `handleCallback(params)` rejects an error, an unknown `state` or one older than 10 minutes, exchanges the code at the accounts token endpoint (form-encoded, no client secret), saves the tokens, then calls `/me` and stores `{id, name, product}`.
- **Tokens:** `accessToken()` refreshes when less than 60 s remain. `#saveToken` keeps the newest refresh token because Spotify may rotate it.
- **Requests:** `api(path)` goes through `fetchJson` with `isSpotifyQuota` (HTTP 429 with reason `QUOTA_EXCEEDED`). On 401 it forces one refresh and retries once.
- **Paging:** `pages(path)` is an async generator. It starts at limit 50, steps down to 20 then 10 on HTTP 400, follows `next`, and waits 100 ms between pages.
- **Listing:** `listPlaylists()` maps `/me/playlists` and puts a `liked` pseudo-playlist first. The total comes from `items.total` or the older `tracks.total`.
- **Reading:** `getPlaylist(id)` reads `/me/tracks` for `liked`. Otherwise it fetches name, owner and `snapshot_id`, then pages `/playlists/{id}/items?additional_types=track`, falling back to `/tracks` on 404 if nothing was read yet. Items that aren't tracks (podcast episodes, local files) are counted as `skipped`.

```mermaid
sequenceDiagram
    participant UI as Local Web App
    participant C as Official API Client
    participant A as Spotify accounts
    participant W as Spotify Web API
    UI->>C: authorizeUrl
    C-->>UI: redirect with code challenge and state
    UI->>C: handleCallback with code and state
    C->>A: token request with code verifier
    A-->>C: access and refresh tokens
    C->>W: GET me
    UI->>C: getPlaylist
    C->>W: GET playlist items, limit 50 then 20 then 10
    W-->>C: pages of items
    C-->>UI: name, owner, snapshotId, tracks, skipped
```

## Key Symbols

- `SpotifyOfficial` — `configured`, `connected`, `authorizeUrl`, `handleCallback`, `disconnect`, `accessToken`, `api`, `pages`, `listPlaylists`, `getPlaylist`
- `pending` (state to verifier map), `isSpotifyQuota`

## Relationships

- **Parent feature**: [[features/spotify-import|Spotify Import]]
- **Uses**: [[components/spotify-import/track-normalizer|Track Normalizer]], [[components/sync-engine/config-and-utilities|Config and Utilities]] (`fetchJson`, `base64url`, `HttpError`), [[components/sync-engine/json-store|JSON Store]] (saved tokens)
- **Called by**: [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] (`importOfficial`, `officialChanged`), [[components/local-web-app/http-server|HTTP Server]] (login routes, playlist listing)
- **Concepts**: [[concepts/loopback-only-security|Loopback-Only Security]]
