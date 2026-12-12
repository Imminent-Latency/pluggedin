---
type: concept
related_features:
  - sync-engine
  - youtube-matching
  - local-web-app
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/concept
  - doctrack/status/active
  - doctrack/audience/agent
---
# Remembered Picks

## What it is

When there's no clear one-to-one YouTube match, the track goes to a review queue instead of being guessed. The owner picks a candidate, pastes a link, searches again, or says there's no good match, and that choice is kept so they're never asked twice:

- **On the track:** a `picked` or `skipped` match record is never re-searched, even with "re-search all".
- **By recording:** picks and skips are also stored by ISRC in `picksByIsrc`, so the same recording in another playlist, or another release of it, is resolved without spending a search (method `remembered-isrc`).
- **Undo:** "Forget my choice" (`unpick`) removes both and puts the track back in review.
- **Manual search never auto-accepts:** a search the owner types always ends in review, so they choose.

## Where it appears

```mermaid
graph LR
    R[Remembered Picks] --> SO[Sync Orchestrator]
    R --> MS[Match Scorer]
    R --> UI[Review UI]
    R --> HS[HTTP Server]
    class R,SO,MS,UI,HS internal-link;
```

- [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] — `pick`, `skip`, `unpick`, and `#applyRemembered` before matching
- [[components/youtube-matching/match-scorer|Match Scorer]] — decides which tracks reach the queue
- [[components/local-web-app/review-ui|Review UI]] — the queue, candidates and buttons
- [[components/local-web-app/http-server|HTTP Server]] — the pick, skip, unpick and research routes

## Key decisions

- [[decisions/adapted-spotdl-matching|Adapted spotDL Matching]] — conservative auto-accept, so the queue catches doubtful cases.
