---
type: interface
implementors:
  - sync-engine
consumers:
  - local-web-app
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/interface
  - doctrack/status/active
  - doctrack/audience/agent
---
# Interface: Export Format

## Contract

`exportPlaylist(id)` returns a document in format `spotify-youtube-sync/v1`, downloaded from the playlist page as a `.youtube-match.json` file named after the playlist ID. It's meant to be imported by the future pluggedin listening lobby, and friends running their own copies can share theirs.

```json
{
  "format": "spotify-youtube-sync/v1",
  "exportedAt": "2026-12-12T00:00:00.000Z",
  "playlist": { "spotifyId": "…", "name": "…", "owner": "…", "source": "official", "youtubePlaylistId": "PL…" },
  "tracks": [
    {
      "spotify": { "id": "…", "uri": "spotify:track:…", "isrc": "…", "name": "…", "artists": ["…"], "album": "…", "durationMs": 215000 },
      "youtube": { "videoId": "…", "title": "…", "channel": "…", "durationSec": 214 },
      "match": { "status": "auto", "method": "search", "score": 91.5 }
    }
  ]
}
```

```mermaid
classDiagram
    class Export {
        +format
        +exportedAt
        +playlist
        +tracks
    }
    class ExportTrack {
        +spotify
        +youtube
        +match
    }
    Export --> ExportTrack
```

## Implementors

- [[components/sync-engine/sync-orchestrator|Sync Orchestrator]]

## Consumers

- [[components/local-web-app/http-server|HTTP Server]] (download route); later the listening lobby

## Validation rules

- Tracks keep Spotify playlist order.
- `youtube` is `null` unless the match status is `auto` or `picked`.
- `match.status` is `auto`, `picked`, `review`, `skipped` or `unmatched`; `match.method` is `isrc`, `search`, `user`, `remembered-isrc`, `reset` or `null`.
- `youtubePlaylistId` is `null` until the playlist has been pushed.
- Change the `format` version if a field changes meaning.
