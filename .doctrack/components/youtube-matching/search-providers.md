---
feature: youtube-matching
type: component
files:
  - spotify-youtube-sync/src/youtube/search.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Search Providers

## Responsibility

Turns a track, or a query the owner typed, into YouTube candidates through one of three interchangeable providers, with a 30-day cache and daily caps.

## Internal Logic

- **Choosing:** `createSearch` returns `YtMusicSearch` for `ytmusic`, `DataApiSearch` for `dataapi`, `MockSearch` for `mock`, and `null` when `YT_SEARCH` is unset. `searchProviderProblem` returns the message shown when matching can't run: no provider chosen, an unknown value, or `dataapi` with neither an API key nor a connected YouTube account.
- **Cache:** results are stored in `state.searchCache` under the provider and query (ytmusic adds the search type) and reused for 30 days, the limit YouTube's API policy sets for stored data. `pruneSearchCache` drops older entries when the CLI starts.
- **Daily counters:** `quotaToday(store)` resets `{date, searches, units}` when the US Pacific date changes. [[components/sync-engine/youtube-account|YouTube Account]] shares the same counters.
- **DataApiSearch:** throws `QuotaError` once `dailySearchCap` searches were made today. Each `search.list` call (type video, 10 results) adds 100 units, then one `videos.list` call (contentDetails, snippet, status) adds 1 unit and supplies durations and embeddability. It uses the API key, or the OAuth bearer token when there's no key. A candidate is a song upload when its channel ends in " - Topic". HTML entities in titles are decoded. A 403 quota error becomes `QuotaError`.
- **YtMusicSearch:** imports youtubei.js on first use (an optional dependency) and creates an `Innertube` client with `retrieve_player: false`. For automatic matching it first searches the ISRC as a song, then runs song and video searches for the query. It keeps up to 8 results per search and 4 of the videos, and pauses 300 ms after each uncached call.
- **MockSearch:** asks the test mock server's mock-search endpoint under `YOUTUBE_API_BASE`.

## Key Symbols

`createSearch`, `searchProviderProblem`, `QuotaError`, `quotaToday`, `pruneSearchCache`, `parseIsoDuration`, `DataApiSearch`, `YtMusicSearch`, `MockSearch`, `CACHE_DAYS`
- Helpers: `cacheGet`, `cachePut`, `decode` (HTML entities in Data API titles)

## Relationships

- **Parent feature**: [[features/youtube-matching|YouTube Matching]]
- **Implements**: [[interfaces/search-provider-contract|Search Provider Contract]]
- **Uses**: [[components/sync-engine/config-and-utilities|Config and Utilities]] (`fetchJson`, `pacificDate`), [[components/sync-engine/json-store|JSON Store]] (cache and counters), [[components/youtube-matching/match-scorer|Match Scorer]] (`buildQuery`)
- **Concept**: [[concepts/quota-budgeting|Quota Budgeting]]
