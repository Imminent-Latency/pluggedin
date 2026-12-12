---
type: decision
status: accepted
date: "2026-12-12"
related_features:
  - youtube-matching
last_updated: "2026-12-12"
tags:
  - doctrack/type/decision
  - doctrack/status/accepted
  - doctrack/audience/agent
---
# Decision: Adapted spotDL Matching

## Status

**Accepted**

## Context

There's no free, keyless service in 2026 that maps a Spotify track to its YouTube upload: Odesli's keyless API was retired on 2026-07-31, and the YouTube Data API allows only about 100 searches a day. Wrong versions (live, sped-up, covers) are the most common mistake when you take the first search result. The owner asked that unclear cases show candidates and let the owner pick.

## Decision

Score candidates locally with an approach adapted from spotDL's matcher: title and artist similarity, a duration score of 100 × e^(−0.1 × Δs), and version-word penalties. Add an ISRC shortcut through YouTube Music, and accept automatically only when a candidate is clearly ahead; everything else goes to review. The details are in [[components/youtube-matching/match-scorer|Match Scorer]].

## Alternatives considered

| Alternative | Pros | Cons | Why rejected |
|-------------|------|------|-------------|
| Take the first search result | Simple | Often a live, cover or sped-up version | Too many wrong matches |
| Odesli / song.link | Exact cross-platform links | Keyless API retired in July 2026 | Not free or keyless any more |
| Review every track by hand | Always right | Slow for big playlists | The owner wanted automatic matching where it's clear |

## Consequences

- `THRESHOLDS` were tuned on test cases only; expect to adjust them after running real playlists.
- The review queue and [[concepts/remembered-picks|Remembered Picks]] carry the cases the scorer won't decide.
- ISRC lookups need the unofficial ytmusic provider; with `dataapi` only search scoring is used.
