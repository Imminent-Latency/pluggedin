---
type: concept
related_features:
  - spotify-import
  - session-extension
  - sync-engine
  - youtube-matching
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/concept
  - doctrack/status/active
  - doctrack/audience/agent
---
# Canonical Track Record

## What it is

Every Spotify track, however it was read, becomes one record: `{id, uri, name, artists, album, durationMs, isrc, explicit}`. The `id` is the 22-character Spotify track ID and is the key for tracks, matches and playlist track lists in the [[components/sync-engine/json-store|JSON Store]]. The ISRC (the recording's international code) is the key for remembered picks across playlists and re-releases.

The research report recommends the same idea for the future listening app: model every track as a canonical record with per-listener playback, so losing Spotify access downgrades listeners to YouTube instead of breaking the room (see [[references/research-report|Research Report]]).

## Where it appears

```mermaid
graph LR
    C[Canonical Track Record] --> N[Track Normalizer]
    C --> H[Page Hook and Bridge]
    C --> W[Background Worker]
    C --> S[Match Scorer]
    C --> E[Export Format]
    class C,N,H,W,S,E internal-link;
```

- [[components/spotify-import/track-normalizer|Track Normalizer]] — the one place that builds it, from Web API, web-player GraphQL and extension shapes.
- [[components/session-extension/page-hook-and-bridge|Page Hook and Bridge]] and [[components/session-extension/background-worker|Background Worker]] — each has a `compact` function producing the same fields minus `id` and `explicit`. **When you add a field, change these two and the normalizer together.**
- [[components/youtube-matching/match-scorer|Match Scorer]] — scores against `name`, `artists`, `album`, `durationMs` and uses `isrc` through the providers.
- [[interfaces/export-format|Export Format]] — embeds the Spotify half of the record for each track.

## Key decisions

- [[decisions/chose-two-spotify-read-routes|Chose Two Spotify Read Routes]] — why there are several input shapes at all.
