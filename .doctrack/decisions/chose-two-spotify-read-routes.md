---
type: decision
status: accepted
date: "2026-12-12"
related_features:
  - spotify-import
  - session-extension
last_updated: "2026-12-12"
tags:
  - doctrack/type/decision
  - doctrack/status/accepted
  - doctrack/audience/agent
---
# Decision: Chose Two Spotify Read Routes

## Status

**Accepted**

## Context

The owner wanted to copy their own Spotify playlists to YouTube. Since February 2026 a hobby Spotify app is on the **Personal tier**: the owner plus five allowlisted users, the owner on Premium, smaller page sizes, fewer endpoints, and possibly no access to other users' playlists. The proof of concept also had a firm constraint: it must never sign in to the owner's accounts or create anything for them; they run it with their own logins.

## Decision

Build both routes and feed them into one normalizer:

1. **Official:** the Spotify Web API through the owner's own developer app, with PKCE and a 127.0.0.1 redirect ([[features/spotify-import|Spotify Import]]). This is the only route that can run unattended.
2. **Unofficial:** a browser extension that reuses the owner's logged-in open.spotify.com session ([[features/session-extension|Session Extension]]). The owner knows this is against Spotify's terms and chose to include it.

## Alternatives considered

| Alternative | Pros | Cons | Why rejected |
|-------------|------|------|-------------|
| Official API only | Within Spotify's terms; unattended | Personal-tier limits may block some playlists | The owner asked for both routes |
| Unofficial only | No developer app needed | Against the terms; needs a browser; can break | No headless sync; the owner asked for both |
| A headless browser that logs in for the owner | Fully automatic | The app would handle their password | Breaks the "never sign in for them" constraint |

## Consequences

- Extension-sourced playlists (source `session:...`) can't be refreshed by the headless sync; the owner re-sends them.
- Three code paths produce track data, so the [[concepts/canonical-track-record|Canonical Track Record]] must stay in step across them.
- The extension must keep the session token in memory only ([[concepts/loopback-only-security|Loopback-Only Security]]).
