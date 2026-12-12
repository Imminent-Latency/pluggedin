---
type: interface
implementors:
  - youtube-matching
consumers:
  - sync-engine
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/interface
  - doctrack/status/active
  - doctrack/audience/agent
---
# Interface: Search Provider Contract

## Contract

Every provider returned by `createSearch` has a `name` and one method:

`search(track, {query}) → Promise<{candidates, isrcCandidates, cached?}>`

- With no `query`, the provider builds one with `buildQuery(track)` (first artist plus the cleaned title) and may also look up the track's ISRC.
- With a `query` (a search the owner typed), it searches that text only and returns no ISRC candidates.

```mermaid
classDiagram
    class SearchProvider {
        +name
        +search(track, options) SearchResult
    }
    class Candidate {
        +videoId
        +title
        +channel
        +artists
        +album
        +durationSec
        +isSong
        +source
        +embeddable
    }
    SearchProvider --> Candidate
```

`isSong` means a YouTube Music "song" upload (an auto-generated "Artist - Topic" channel). `source` is `dataapi`, `ytmusic-song`, `ytmusic-video` or `mock`. `embeddable` is set only by the Data API.

## Implementors

- [[components/youtube-matching/search-providers|Search Providers]] — `DataApiSearch`, `YtMusicSearch`, `MockSearch`

## Consumers

- [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] (`matchTrack`), which passes the result to [[components/youtube-matching/match-scorer|Match Scorer]]

## Validation rules

- Throw `QuotaError` when a daily cap or Google's quota is reached, so jobs pause instead of failing ([[concepts/quota-budgeting|Quota Budgeting]]).
- `durationSec` is a number of seconds or `null`; `videoId` is the 11-character YouTube ID.
