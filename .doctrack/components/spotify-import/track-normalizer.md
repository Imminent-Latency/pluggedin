---
feature: spotify-import
type: component
files:
  - spotify-youtube-sync/src/spotify/normalize.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Track Normalizer

## Responsibility

`normalizeTrack` turns any Spotify track shape into the canonical record `{id, uri, name, artists, album, durationMs, isrc, explicit}`, or returns `null` for anything that isn't a catalogue track.

## Internal Logic

- **Identity:** needs a `spotify:track:` URI with a 22-character ID (or an `id` with `type: 'track'`) and a non-empty name. Local files (`is_local`) are dropped.
- **Artists:** read from an array of strings or `{name}` objects (Web API and the extension's compact shape), `artists.items[].profile.name` (web-player GraphQL), or `firstArtist.items`.
- **Album:** `album.name`, `albumOfTrack.name`, or a plain `album` string.
- **Duration:** the first positive value of `duration_ms`, `durationMs`, `duration.totalMilliseconds` or `trackDuration.totalMilliseconds`.
- **ISRC:** `external_ids.isrc` or `isrc`, upper-cased.
- **Playlist items:** `trackFromPlaylistItem(item)` reads the 2026 `item` field, falls back to the older `track` field, and drops non-track items such as podcast episodes.

```mermaid
flowchart TD
    Raw[Raw Spotify object] --> Check{Track URI and name present?}
    Check -->|no, or a local file| Drop[null]
    Check -->|yes| Fields[Read artists, album, duration, ISRC]
    Fields --> Rec[Canonical track record]
```

## Key Symbols

`normalizeTrack`, `trackFromPlaylistItem`, `artistsOf`, `durationOf`, `TRACK_URI`, `str` (trimmed string or empty)

## Relationships

- **Parent feature**: [[features/spotify-import|Spotify Import]]
- **Concept**: [[concepts/canonical-track-record|Canonical Track Record]]
- **Mirrored by**: the `compact` functions in [[components/session-extension/page-hook-and-bridge|Page Hook and Bridge]] and [[components/session-extension/background-worker|Background Worker]]. Change all three together.
- **Consumers**: [[components/spotify-import/official-api-client|Official API Client]], [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] (`ingestSession`)
