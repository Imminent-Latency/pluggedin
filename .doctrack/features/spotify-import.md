---
feature: spotify-import
type: feature
doctrack_version: "4.0.0"
files:
  - spotify-youtube-sync/src/spotify/official.js
  - spotify-youtube-sync/src/spotify/normalize.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/feature
  - doctrack/status/active
  - doctrack/audience/agent
---
# Spotify Import

## Purpose

Gets the owner's Spotify playlists and Liked Songs into the local store as canonical track records. This note covers the **official route**: the Spotify Web API through the owner's own developer app (Personal tier, Authorization Code with PKCE, no client secret). The unofficial route lives in [[features/session-extension|Session Extension]]. Both routes end in the same normalizer, so everything downstream sees one track shape.

## Architecture

```mermaid
flowchart LR
    UI[Local Web App] -->|Connect Spotify| Client[Official API Client]
    Client -->|PKCE token exchange| Accounts[Spotify accounts service]
    Client -->|playlists, items, liked tracks| API[Spotify Web API]
    Client --> Norm[Track Normalizer]
    Ext[Session Extension] -->|ingest payload| Norm
    Norm --> Engine[Sync Engine]
    class UI,Client,Norm,Ext,Engine internal-link;
```

## Components

- [[components/spotify-import/official-api-client|Official API Client]] — PKCE login, token refresh, paging with a page-size fallback, playlist and Liked Songs reads.
- [[components/spotify-import/track-normalizer|Track Normalizer]] — turns Web API, web-player GraphQL and extension shapes into one track record.

## Key Files

- `spotify-youtube-sync/src/spotify/official.js` — `SpotifyOfficial`
- `spotify-youtube-sync/src/spotify/normalize.js` — `normalizeTrack`, `trackFromPlaylistItem`

## 2026 API constraints this code works around

- **Loopback redirect:** Spotify banned `localhost` redirect URIs on 2025-11-27, so the default is `http://127.0.0.1:8888/callback` (set with `SPOTIFY_REDIRECT_URI`).
- **Premium owner:** Personal-tier apps need the owner on Premium. The callback page warns when `/me` reports another plan.
- **February 2026 changes:** the playlist tracks endpoint became `/items` and each entry's track moved from `track` to `item`; page-size limits shrank. The client tries `/items` first and falls back to `/tracks` on 404, and steps the page size down from 50 to 20 to 10 on HTTP 400.
- **ISRC:** `external_ids.isrc` came back in March 2026; matching uses it (see [[features/youtube-matching|YouTube Matching]]).
- **Untested with a real login:** whether Personal-tier apps may still read followed playlists owned by other users, and Liked Songs.

## Dependencies

- **Internal**: [[features/sync-engine|Sync Engine]] stores the result (`Sync.importOfficial`, `Sync.officialChanged`); [[features/local-web-app|Local Web App]] serves the login routes.
- **Concepts**: [[concepts/canonical-track-record|Canonical Track Record]], [[concepts/loopback-only-security|Loopback-Only Security]]
- **Decisions**: [[decisions/chose-two-spotify-read-routes|Chose Two Spotify Read Routes]]
- **Interfaces**: [[interfaces/local-http-api|Local HTTP API]]

## API Surface

Internal helpers: `isSpotifyQuota`, `artistsOf`, `durationOf`, `str`.

`SpotifyOfficial`: `configured`, `connected`, `authorizeUrl()`, `handleCallback(params)`, `accessToken()`, `api(path)`, `pages(path)`, `listPlaylists()`, `getPlaylist(id)`, `disconnect()`.
