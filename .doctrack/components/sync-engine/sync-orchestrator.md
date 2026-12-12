---
feature: sync-engine
type: component
files:
  - spotify-youtube-sync/src/sync.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Sync Orchestrator

## Responsibility

The `Sync` class ties import, matching, the owner's picks, YouTube pushes and export together over the shared store.

## Internal Logic

- **Import:** `#upsertPlaylist` merges tracks into `state.tracks` (keeping an ISRC already known), dedupes track IDs in playlist order, keeps the playlist's existing `youtube` record and saves. `importOfficial(id)` reads through the official client and sets source `official`. `officialChanged(id)` compares the stored `snapshot_id` with Spotify's; Liked Songs or a missing snapshot always counts as changed.
- **Extension data:** `ingestSession(payload)` accepts only alphanumeric playlist IDs, normalizes every track, sets source `session:` plus the payload's `via` (`session-api` or `passive`), and records the time in `state.session`.
- **Matching:** `matchPlaylist(id, {force, onProgress})` first applies remembered choices (`#applyRemembered`: an existing pick or skip on the track, then a pick by ISRC), then matches the rest one at a time. With `force` it re-searches tracks that aren't picked or skipped. A `QuotaError` returns `{paused: true, reason, remaining}` instead of failing. It gives up only if the first 5 attempts all fail.
- **One track:** `matchTrack(trackId, {query})` searches, runs `classify`, and stores status (`none` becomes `review`), method, the best video, slimmed candidates, provider and query.
- **Owner choices:** `pick` requires an 11-character video ID, fills title and channel from the stored candidates, and remembers the pick by ISRC in `picksByIsrc`. `skip` stores "no good match" (remembered by ISRC as `{videoId: null}`). `unpick` forgets both and puts the track back to review.
- **Push:** `pushPlaylist(id)` builds the wanted list from `auto` and `picked` videos in playlist order, without duplicates. It creates a YouTube playlist named after the Spotify one plus "(from Spotify)" when none exists or the old one returns 404, adds missing videos, and removes only items it added itself (`youtube.added`, video ID to playlist item ID) that are no longer wanted. Videos that fail to add (deleted or private) are recorded in `youtube.failed`. A `QuotaError` returns a paused result with partial counts.
- **Export:** `exportPlaylist(id)` builds the [[interfaces/export-format|Export Format]] document.

```mermaid
stateDiagram-v2
    [*] --> Unmatched
    Unmatched --> Auto : classify says auto
    Unmatched --> Review : classify says review or none
    Unmatched --> Picked : remembered ISRC pick
    Unmatched --> Skipped : remembered ISRC skip
    Review --> Picked : pick
    Review --> Skipped : skip
    Auto --> Picked : pick another video
    Auto --> Review : manual re-search
    Picked --> Review : unpick
    Skipped --> Review : unpick
```

## Key Symbols

`Sync`, `importOfficial`, `officialChanged`, `ingestSession`, `matchTrack`, `matchPlaylist`, `pick`, `skip`, `unpick`, `summary`, `desiredVideoIds`, `pushPlaylist`, `exportPlaylist`, `slim`

## Relationships

- **Parent feature**: [[features/sync-engine|Sync Engine]]
- **Uses**: [[components/spotify-import/official-api-client|Official API Client]], [[components/spotify-import/track-normalizer|Track Normalizer]], [[components/youtube-matching/match-scorer|Match Scorer]], [[components/youtube-matching/search-providers|Search Providers]], [[components/sync-engine/youtube-account|YouTube Account]], [[components/sync-engine/json-store|JSON Store]]
- **Called by**: [[components/local-web-app/http-server|HTTP Server]], [[components/local-web-app/cli|CLI]]
- **Concepts**: [[concepts/remembered-picks|Remembered Picks]], [[concepts/quota-budgeting|Quota Budgeting]]
- **Decision**: [[decisions/push-only-removes-own-items|Push Only Removes Its Own Items]]
