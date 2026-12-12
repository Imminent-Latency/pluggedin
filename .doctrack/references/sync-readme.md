---
type: reference
original_path: spotify-youtube-sync/README.md
files:
  - spotify-youtube-sync/README.md
  - spotify-youtube-sync/package.json
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/reference
  - doctrack/status/active
  - doctrack/audience/agent
---
# Sync README Reference

Summary of the proof of concept's own README, the setup guide written for the owner.

## Overview

- **Requirements and quick start:** Node 22 or newer, `npm install`, copy `.env.example` to `.env`, `npm start`, open `http://127.0.0.1:8888`.
- **Step 1, Spotify developer app (official route):** create an app in the Spotify developer dashboard, register the redirect URI `http://127.0.0.1:8888/callback` exactly, tick Web API, and copy the client ID (no secret needed). The owner can use the app straight away; up to 5 friends can be added under User Management. See [[features/spotify-import|Spotify Import]].
- **Step 2a, YouTube search:** choose `YT_SEARCH=dataapi` (needs an API key or a connected account; about 90 searches a day) or `ytmusic` (unofficial, no quota). See [[features/youtube-matching|YouTube Matching]].
- **Step 2b, real YouTube playlists (optional):** a Google Cloud project with the YouTube Data API, an OAuth consent screen and a "Desktop app" client; Testing-mode refresh tokens expire after 7 days.
- **Step 3, using it:** load playlists, import, match, review, push, export.
- **Step 4, unofficial route:** load the unpacked extension in Chrome or Firefox, open open.spotify.com, use the popup's two paths. See [[features/session-extension|Session Extension]].
- **How matching works**, **running on the Proxmox box** ([[guides/deployment|Deployment Guide]]), **sharing into the lobby** ([[interfaces/export-format|Export Format]]), **known limits** (no reordering, podcasts and local files skipped, Liked Songs and ytmusic untested), **tests**, and a **checklist of what to test first with real logins**.

## Related notes

- [[guides/development|Development Guide]]
- [[features/test-suite|Test Suite]]
- [[references/readme|README Reference]]
