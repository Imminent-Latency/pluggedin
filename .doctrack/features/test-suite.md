---
feature: test-suite
type: feature
doctrack_version: "4.0.0"
files:
  - spotify-youtube-sync/test/match.test.js
  - spotify-youtube-sync/test/e2e.test.js
  - spotify-youtube-sync/test/mock-services.js
  - spotify-youtube-sync/test/extension-browser.mjs
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/feature
  - doctrack/status/active
  - doctrack/audience/agent
---
# Test Suite

## Purpose

Proves the proof of concept works end to end without real accounts. Nothing here talks to the real Spotify, YouTube or Google; a mock server stands in for all of them. Real-login testing is still to do (see the checklist in [[references/sync-readme|Sync README]]).

## Architecture

```mermaid
flowchart LR
    Unit[match tests] --> Scorer[Match Scorer]
    E2E[end-to-end tests] -->|runs the real CLI and server| App[Local Web App]
    App -->|base URLs from env| Mock[Mock services]
    Browser[extension browser test] -->|Chromium with the unpacked extension| Ext[Session Extension]
    Ext --> App
    class Scorer,App,Ext internal-link;
```

## Key Files

- `spotify-youtube-sync/test/match.test.js` — 9 matcher cases (see [[components/youtube-matching/match-scorer|Match Scorer]]).
- `spotify-youtube-sync/test/e2e.test.js` — 11 tests that start the real app against the mocks: dashboard prompts, PKCE login and import, auto versus review matching, pick, re-search, pasted link and skip, remembered picks across playlists without a new search, idempotent push that also removes tracks removed on Spotify, export, extension ingest with web-player GraphQL shapes, the local security checks, a search cap pausing cleanly, and the headless CLI sync. Child processes run through async `execFile` so the in-process mocks keep serving.
- `spotify-youtube-sync/test/mock-services.js` — `createMock()`: one HTTP server faking the Spotify accounts service and Web API, Google OAuth, the YouTube Data API (search, videos, playlists, playlist items) and the mock-search endpoint. The app is pointed at it with the `*_BASE` settings.
- `spotify-youtube-sync/test/extension-browser.mjs` — optional, not part of `npm test`; needs Playwright with Chromium. It loads the unpacked extension against a fake open.spotify.com page and checks token capture, that passive capture ignores recommendations, both ingest paths, and that the token never reaches the app's state.

## Test helpers

- Matcher tests: `T` (track fixture), `C` (candidate fixture)
- End-to-end: `envFor`, `browse`, `post`, `runJob`, `vids`, `gqlTrack`, `sleep`
- Mocks: `createMock`, `b64url`, `id22`, `track`, `v`, `json`, `form`, `auth`, `page`

## Running

`npm test` runs the 20 Node tests (`node --test` over the test files in the test folder); the browser test runs with `node test/extension-browser.mjs`. See [[guides/development|Development Guide]].

## Dependencies

- **Internal**: [[features/youtube-matching|YouTube Matching]], [[features/local-web-app|Local Web App]], [[features/sync-engine|Sync Engine]], [[features/spotify-import|Spotify Import]], [[features/session-extension|Session Extension]]
- **Concepts**: [[concepts/loopback-only-security|Loopback-Only Security]], [[concepts/quota-budgeting|Quota Budgeting]]
