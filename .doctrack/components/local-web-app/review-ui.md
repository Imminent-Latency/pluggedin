---
feature: local-web-app
type: component
files:
  - spotify-youtube-sync/src/ui/render.js
  - spotify-youtube-sync/src/ui/app.js
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/component
  - doctrack/status/active
  - doctrack/audience/agent
---
# Review UI

## Responsibility

Renders the dashboard, playlist pages and the review queue as server-side HTML, and handles buttons and forms with a small framework-free script.

## Internal Logic

- **Rendering (`render.js`):** every value from a user or an API passes through `h()` (`escapeHtml`).
  - `dashboard` shows Spotify, extension and YouTube cards (with today's Pacific-time quota use), the imported playlists with match counts, and the official playlist list with Import buttons.
  - `playlistPage` shows counts by status, the job buttons (re-import, match new tracks, re-search all, push to YouTube), Export JSON, an unsaved "quick play" link for the first 50 matches, and tabs for "Needs review" and "All tracks".
  - `trackRow` renders one track with its status badge and chosen video. `reviewPanel` lists the candidates with thumbnails, score breakdown and a click-to-play embed, plus forms to paste a link or search again, "No good match" and "Forget my choice".
  - Also `layout`, `messagePage` and `sourceLabel`.
- **Behaviour (`app.js`):** buttons declare a `data-action`: `load-playlists`, `post`, `job`, `toggle`, `preview`, `pick`, `skip`, `unpick`; forms use `pick-url` and `research`. `watchJob` polls the job every second, draws a progress bar and reloads when done or paused. `refreshTrack` swaps one row for a fresh copy from the track fragment route. Widths are set from script because the CSP blocks inline styles. The preview embed uses youtube-nocookie with a `strict-origin-when-cross-origin` referrer (YouTube refuses embeds with no referrer).

## Key Symbols

`layout`, `dashboard`, `playlistPage`, `trackRow`, `reviewPanel`, `messagePage`, `sourceLabel`, `badge`, `post`, `watchJob`, `refreshTrack`, `toast`
- Helpers: `fmt` (seconds as m:ss), `thumb` (thumbnail URL), `watch` (watch URL), `playlistId` (the current page's playlist)

## Relationships

- **Parent feature**: [[features/local-web-app|Local Web App]]
- **Served by**: [[components/local-web-app/http-server|HTTP Server]]
- **Consumes**: [[interfaces/local-http-api|Local HTTP API]]
- **Concepts**: [[concepts/remembered-picks|Remembered Picks]], [[concepts/loopback-only-security|Loopback-Only Security]]
