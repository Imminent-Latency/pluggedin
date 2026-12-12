---
type: concept
related_features:
  - youtube-matching
  - sync-engine
  - local-web-app
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/concept
  - doctrack/status/active
  - doctrack/audience/agent
---
# Quota Budgeting

## What it is

YouTube's Data API gives a project 10,000 units a day, resetting at midnight US Pacific time, and since June 2026 `search.list` is limited to about 100 calls a day by default. The app treats running out as a normal pause, not a failure:

- **One daily counter.** `quotaToday` keeps `{date, searches, units}` in the store and resets it when `pacificDate()` changes. Search and playlist writes share it.
- **Own limits below Google's.** Searching stops at `YT_DAILY_SEARCH_CAP` (default 90) and writes stop before `YT_DAILY_UNIT_BUDGET` (default 9,000 units).
- **`QuotaError` pauses jobs.** `matchPlaylist` and `pushPlaylist` catch it and return `paused: true` with a reason and partial counts; the UI shows the job as paused and the next run (or the timer) carries on.
- **No retries on quota errors.** `fetchJson` retries 429 and 5xx but never a response the caller marks as a quota error, for YouTube (403 with a quota reason) and Spotify (429 with `QUOTA_EXCEEDED`).
- **Cache.** Search results are reused for 30 days, YouTube's limit for keeping API data, so re-running a playlist costs no searches.

| Call | Units |
|------|-------|
| search.list | 100 |
| videos.list (up to 50 IDs) | 1 |
| playlists.insert | 50 |
| playlistItems.list (page of 50) | 1 |
| playlistItems.insert | 50 |
| playlistItems.delete | 50 |

The unofficial ytmusic provider has no quota, which is why it exists as an option.

## Where it appears

```mermaid
graph LR
    Q[Quota Budgeting] --> SP[Search Providers]
    Q --> YA[YouTube Account]
    Q --> SO[Sync Orchestrator]
    Q --> CU[Config and Utilities]
    class Q,SP,YA,SO,CU internal-link;
```

- [[components/youtube-matching/search-providers|Search Providers]] — search cap, cache, `quotaToday`, `QuotaError`
- [[components/sync-engine/youtube-account|YouTube Account]] — unit budget on every write
- [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] — turns `QuotaError` into paused results
- [[components/sync-engine/config-and-utilities|Config and Utilities]] — `fetchJson`, `pacificDate`

## Key decisions

- [[decisions/adapted-spotdl-matching|Adapted spotDL Matching]] — ISRC lookups and caching keep searches per track low.
