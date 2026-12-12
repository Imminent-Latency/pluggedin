---
type: interface
implementors:
  - local-web-app
consumers:
  - local-web-app
  - session-extension
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/interface
  - doctrack/status/active
  - doctrack/audience/agent
---
# Interface: Local HTTP API

## Contract

Served by [[components/local-web-app/http-server|HTTP Server]] on `http://127.0.0.1:PORT` (default 8888). Track IDs are 22 alphanumeric characters; playlist IDs are alphanumeric (`liked` for Liked Songs).

| Method | Path | Purpose | Used by |
|--------|------|---------|---------|
| GET | / | Dashboard | Browser |
| GET | /static/app.js, /static/style.css | UI assets | Browser |
| GET | /auth/spotify | Redirect to Spotify login | Browser |
| GET | /callback (path of `SPOTIFY_REDIRECT_URI`) | Spotify OAuth callback | Browser |
| GET | /auth/google | Redirect to Google login | Browser |
| GET | /auth/google/callback (path of `GOOGLE_REDIRECT_URI`) | Google OAuth callback | Browser |
| GET | /playlist/:id?view=review or all | Playlist page | Browser |
| GET | /fragment/track/:trackId?playlist=&open= | One track row as HTML | Review UI |
| GET | /api/status | `{ok, app, session}` liveness check | Extension |
| GET | /api/jobs/:jobId | Job progress | Review UI |
| GET | /api/playlists/:id/export | Download the export file | Browser |
| POST | /api/spotify/playlists | Refresh the official playlist list; `{count}` | Review UI |
| POST | /api/spotify/disconnect, /api/google/disconnect | Forget saved logins | Review UI |
| POST | /api/ingest | Receive extension data; `{imported}` | Extension |
| POST | /api/playlists/:id/import-official | Start an import job (202) | Review UI |
| POST | /api/playlists/:id/match | Start a match job, body `{force}` (202) | Review UI |
| POST | /api/playlists/:id/push | Start a push job (202) | Review UI |
| POST | /api/tracks/:trackId/pick | Body `{videoId}` or `{url}` | Review UI |
| POST | /api/tracks/:trackId/skip, /unpick | Record or forget "no good match" or a pick | Review UI |
| POST | /api/tracks/:trackId/research | Body `{query}` (up to 200 characters); returns the match record in review | Review UI |

```mermaid
classDiagram
    class Job {
        +id
        +playlistId
        +label
        +status
        +done
        +total
        +stats
        +message
        +result
    }
```

Job `status` is `running`, `done`, `paused` (quota; `message` says why) or `error`.

## Implementors

- [[features/local-web-app|Local Web App]]

## Consumers

- [[components/local-web-app/review-ui|Review UI]]
- [[components/session-extension/background-worker|Background Worker]] (status and ingest only)

## Validation rules

- Only `Host: 127.0.0.1:PORT` or `localhost:PORT` (421 otherwise).
- POST requests need `Content-Type: application/json` (415) and, if they carry an Origin, the app's own or an extension's (403). Bodies up to 20 MB.
- Match and research return 400 with the reason when no search provider is usable.
- See [[concepts/loopback-only-security|Loopback-Only Security]].
