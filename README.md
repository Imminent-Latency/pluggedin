# pluggedin

A Plug.dj-style "listen together" app for a small group of friends: a shared room, a DJ rotation, and everyone hearing the same track at the same time. It's meant to be free, open source and zero cost.

This repository starts with the research and a first proof of concept. The listening app itself isn't built yet.

## What's here

| Path | What it is |
|---|---|
| [`research/live-music-sharing-app-research.md`](research/live-music-sharing-app-research.md) | The research report (December 2026). It covers Spotify, YouTube and SoundCloud integration, song search and matching, synced playback, an offline-first stack with free serverless hosting, copyright risk, and later MIDI/DJ options, ending with a recommended stack and a phased plan. |
| [`research/notes/`](research/notes/) | The sourced notes behind the report, one file per topic. |
| [`spotify-youtube-sync/`](spotify-youtube-sync/) | Proof of concept: a one-way sync from Spotify playlists to YouTube, with a review page for uncertain matches and remembered picks. It reads Spotify either through the official Web API or through a browser extension that uses your logged-in web session (unofficial). Setup steps are in its README. |

## Status

- **Research:** done as of December 2026. Some facts came from search excerpts because official pages couldn't be fetched; the report and notes flag which ones.
- **Sync proof of concept:** built and tested only against fake Spotify and YouTube servers, with 20 automated tests plus a browser test of the extension. It hasn't yet been run with real accounts. The checklist at the end of `spotify-youtube-sync/README.md` lists what to try first.
