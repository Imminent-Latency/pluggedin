---
type: interface
implementors:
  - session-extension
consumers:
  - sync-engine
  - local-web-app
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/interface
  - doctrack/status/active
  - doctrack/audience/agent
---
# Interface: Session Ingest Payload

## Contract

The JSON body the extension posts to the local app's ingest route.

```json
{
  "via": "session-api",
  "playlists": [
    {
      "id": "37i9dQZF1DXcBWIGoYBM5M",
      "name": "Road trip",
      "owner": "Your Name",
      "snapshotId": "abc123",
      "tracks": [
        { "uri": "spotify:track:4uLU6hMCjMI75M1A2tKUQC", "name": "Song", "artists": ["Artist"],
          "album": "Album", "durationMs": 215000, "isrc": "USUM71703861" }
      ]
    }
  ]
}
```

- `via` is `session-api` (path A) or `passive` (path B); the playlist's source becomes `session:` plus this value.
- Passive captures send only `id`, `name` and `tracks`.
- The reply is `{"imported": [{"id", "name", "tracks"}]}`, with the number of tracks stored per playlist.

```mermaid
classDiagram
    class IngestPayload {
        +via
        +playlists
    }
    class IngestPlaylist {
        +id
        +name
        +owner
        +snapshotId
        +tracks
    }
    IngestPayload --> IngestPlaylist
```

## Implementors

- [[components/session-extension/background-worker|Background Worker]] (`sendPlaylists`, `sendCaptured`)

## Consumers

- [[components/local-web-app/http-server|HTTP Server]] (route) and [[components/sync-engine/sync-orchestrator|Sync Orchestrator]] (`ingestSession`)

## Validation rules

- The extension sends only IDs that are 22 alphanumeric characters or `liked`; the app skips any ID that isn't alphanumeric.
- Each track goes through [[components/spotify-import/track-normalizer|Track Normalizer]]; invalid tracks are dropped, and a playlist with none left is reported with 0 tracks and not stored.
- Track objects follow the [[concepts/canonical-track-record|Canonical Track Record]] fields (without `id` and `explicit`).
