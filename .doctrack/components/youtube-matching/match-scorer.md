---
feature: youtube-matching
type: component
files:
  - spotify-youtube-sync/src/match.js
  - spotify-youtube-sync/test/match.test.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Match Scorer

## Responsibility

Scores each YouTube candidate against a Spotify track and decides whether the track is `auto` (accept), `review` (ask the owner) or `none` (nothing found).

## Internal Logic

- **Text cleanup:** `fold` applies NFKD, strips accents, lower-cases, turns `&` into "and", and keeps Latin, Cyrillic, kana, CJK and Hangul characters. `coreTitle` removes "feat." credits, brackets made only of noise words such as "(Official Video)", and Spotify suffixes like " - 2011 Remaster".
- **Similarity:** an LCS-based `ratio` plus rapidfuzz-style `tokenSortRatio` and `tokenSetRatio`. The title score blends 0.6 × set and 0.4 × sort, and is also tried against each side of an "Artist - Title" video title.
- **Artist score:** the best token-set ratio of the primary artist against the candidate's artists, its cleaned channel name (" - Topic", "VEVO", "official", "tv" and "channel" removed) and the left side of the title. Other artists count at 0.9. If the primary artist's name appears in the video title, the score is at least 95.
- **Duration score:** 100 × e^(−0.1 × Δs), or 40 when a length is unknown.
- **Version penalty:** +15 for each version word (live, remix, acoustic, slowed, karaoke, cover and others in `VERSION_WORDS`) on the candidate but not on the Spotify track, +10 for a version word in the Spotify title that the candidate lacks, capped at 45. Bonuses: +6 for a YouTube Music "song" (Topic) upload, +3 for "official audio".
- **Total:** 0.4 × title + 0.3 × artist + 0.3 × duration + bonus − penalty, clamped to 0–100. A candidate is **eligible** when title ≥ 60, artist ≥ 55, there's no penalty and Δ ≤ 15 s.
- **`classify`:** first, exactly one ISRC "song" result with Δ ≤ 10 s and title ≥ 50 is accepted (method `isrc`). Otherwise candidates are sorted eligible-first by score. The top one is accepted (method `search`) only if it's eligible, scores at least 82, is within 7 s, and beats the next eligible candidate by 8 points or is a song upload when that one isn't. Everything else goes to review with the top 5. No candidates at all gives `none`, which the orchestrator stores as review.

```mermaid
flowchart TD
    Start[classify] --> Isrc{Exactly one ISRC song within 10 s?}
    Isrc -->|yes| AutoIsrc[auto via ISRC]
    Isrc -->|no| Score[Score and sort candidates]
    Score --> Any{Any candidates?}
    Any -->|no| None[none]
    Any -->|yes| Clear{Eligible, score at least 82, within 7 s, clear margin?}
    Clear -->|yes| Auto[auto via search]
    Clear -->|no| Review[review with top 5]
```

## Key Symbols

`THRESHOLDS`, `VERSION_WORDS`, `NOISE`, `fold`, `coreTitle`, `versionTags`, `ratio`, `tokenSortRatio`, `tokenSetRatio`, `scoreCandidate`, `classify`, `buildQuery`
- Helpers: `lcs` (longest common subsequence), `blend` (0.6 set + 0.4 sort), `cleanChannel`, `containsWords`, `best` (best artist similarity), `dedupe` (by video ID)
- Test fixtures: `T` (a track) and `C` (a candidate)

## Tests

`spotify-youtube-sync/test/match.test.js` has 9 cases: noise stripping, Topic upload beating the music video, two Topic uploads going to review, version traps never auto-matching, ISRC wins, same-title wrong songs, no candidates, and the score breakdown shown in the review UI.

## Relationships

- **Parent feature**: [[features/youtube-matching|YouTube Matching]]
- **Consumes**: [[interfaces/search-provider-contract|Search Provider Contract]] candidates
- **Called by**: [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] (`matchTrack`)
- **Decision**: [[decisions/adapted-spotdl-matching|Adapted spotDL Matching]]
