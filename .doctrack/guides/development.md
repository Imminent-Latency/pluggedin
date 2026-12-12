---
type: guide
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/guide
  - doctrack/status/active
  - doctrack/audience/human
---
# Development Guide

How to run and test the Spotify-to-YouTube sync proof of concept locally. Account setup (the Spotify developer app, YouTube search keys, the Google OAuth client and the extension) is in [[references/sync-readme|Sync README]].

## Run it

1. Install Node 22 or newer.
2. In the spotify-youtube-sync folder, run `npm install` (it only adds the optional youtubei.js package).
3. Copy `.env.example` to `.env` and fill in at least `SPOTIFY_CLIENT_ID` and `YT_SEARCH`.
4. Run `npm start` and open `http://127.0.0.1:8888`.
5. Headless commands: `npm run sync` (re-import, match and push) and `npm run status`.

## Test it

```bash
cd spotify-youtube-sync
npm test                          # 20 tests: matcher plus the whole app against mock services
node test/extension-browser.mjs   # optional: the extension in Chromium, needs Playwright
```

No real accounts are used. See [[features/test-suite|Test Suite]].

## Keep the docs in step

This repo keeps a doctrack vault in `.doctrack/`. Claude Code sessions install the CLI automatically through the session-start hook; elsewhere, install it once per machine with `npx github:liamstar97/doctrack`. Then:

```bash
doctrack impact <file>        # which notes describe a file you changed
doctrack validate --all       # check links, file references, tags and diagrams
doctrack refresh              # list notes that look stale
```

Never commit `.env` or the data folder; both are gitignored.

## Related

- [[features/local-web-app|Local Web App]]
- [[guides/deployment|Deployment Guide]]
