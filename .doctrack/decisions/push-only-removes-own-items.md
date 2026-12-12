---
type: decision
status: accepted
date: "2026-12-12"
related_features:
  - sync-engine
last_updated: "2026-12-12"
tags:
  - doctrack/type/decision
  - doctrack/status/accepted
  - doctrack/audience/agent
---
# Decision: Push Only Removes Its Own Items

## Status

**Accepted**

## Context

The sync is one way, Spotify to YouTube. The owner may also add videos to the YouTube copy by hand. Every YouTube playlist write costs 50 of the 10,000 daily units.

## Decision

`pushPlaylist` remembers which playlist items it added (`youtube.added`, video ID to playlist item ID). It adds wanted videos that are missing, and removes a video only if the app added it and its track has left the Spotify playlist (or lost its match). Manual additions are never touched. If the YouTube playlist was deleted (404), a new one is created. The playlist description says this.

## Alternatives considered

| Alternative | Pros | Cons | Why rejected |
|-------------|------|------|-------------|
| Mirror exactly | YouTube always equals Spotify | Deletes the owner's manual additions | Surprising and destructive |
| Append only | Never deletes anything | Removed Spotify tracks stay forever | The copy drifts from the source |

## Consequences

- Order isn't synced: new videos are appended and existing ones aren't moved.
- Videos that fail to add (deleted or private) are recorded in `youtube.failed` and retried on the next push.
- A push can pause on quota partway and resume later without duplicates.
- See [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] and [[concepts/quota-budgeting|Quota Budgeting]].
