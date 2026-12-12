---
feature: youtube-matching
type: feature
doctrack_version: "4.0.0"
files:
  - spotify-youtube-sync/src/match.js
  - spotify-youtube-sync/src/youtube/search.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/feature
  - doctrack/status/active
  - doctrack/audience/agent
---
# YouTube Matching

## Purpose

Finds the YouTube upload of the same recording for each Spotify track. Clear matches are accepted automatically. Anything uncertain goes to a review queue with up to five scored candidates, and the owner's choice is remembered (see [[concepts/remembered-picks|Remembered Picks]]).

## Architecture

```mermaid
flowchart LR
    Track[Canonical track] --> Query[buildQuery]
    Query --> Provider[Search Providers]
    Provider -->|candidates and ISRC candidates| Scorer[Match Scorer]
    Scorer -->|auto| Accepted[Auto-matched]
    Scorer -->|review| Queue[Review queue]
    class Provider,Scorer internal-link;
```

## Components

- [[components/youtube-matching/match-scorer|Match Scorer]] — spotDL-style scoring, the `THRESHOLDS` table and `classify`.
- [[components/youtube-matching/search-providers|Search Providers]] — the official Data API, unofficial YouTube Music search, and a test mock behind one contract.

## Key Files

- `spotify-youtube-sync/src/match.js` — text folding, similarity, `scoreCandidate`, `classify`, `buildQuery`
- `spotify-youtube-sync/src/youtube/search.js` — `createSearch`, providers, search cache, `quotaToday`, `QuotaError`

## Providers (chosen with `YT_SEARCH`)

| Provider | How it searches | Limits |
|----------|-----------------|--------|
| dataapi | YouTube Data API v3 `search.list` plus `videos.list`, with an API key or the owner's OAuth token | About 100 searches a day by default; the app stops at `YT_DAILY_SEARCH_CAP` (90). Each search costs 100 units. |
| ytmusic | youtubei.js Innertube music search, including an ISRC lookup | No key and no quota, but against YouTube's terms and may break without notice. |
| mock | The test mock server | Tests only. |

## Dependencies

- **Internal**: [[features/sync-engine|Sync Engine]] calls matching through `Sync.matchTrack`; [[features/spotify-import|Spotify Import]] supplies the tracks.
- **Concepts**: [[concepts/remembered-picks|Remembered Picks]], [[concepts/quota-budgeting|Quota Budgeting]], [[concepts/canonical-track-record|Canonical Track Record]]
- **Decisions**: [[decisions/adapted-spotdl-matching|Adapted spotDL Matching]]
- **Interfaces**: [[interfaces/search-provider-contract|Search Provider Contract]]

## API Surface

- From the scorer: `classify(track, candidates, {isrcCandidates})`, `scoreCandidate`, `buildQuery`, `coreTitle`, `versionTags`, `THRESHOLDS`
- From the providers: `createSearch(config, store, google)`, `searchProviderProblem`, `quotaToday`, `pruneSearchCache`, `QuotaError`, `parseIsoDuration`
- Internal: `fold`, `lcs`, `ratio`, `tokenSortRatio`, `tokenSetRatio`, `blend`, `cleanChannel`, `containsWords`, `best`, `dedupe` (scorer); `cacheGet`, `cachePut`, `decode`, `DataApiSearch`, `YtMusicSearch`, `MockSearch` (providers)
