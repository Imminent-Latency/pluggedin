---
type: reference
original_path: research/live-music-sharing-app-research.md
files:
  - research/live-music-sharing-app-research.md
  - research/notes/spotify.md
  - research/notes/youtube.md
  - research/notes/soundcloud_and_free_catalogs.md
  - research/notes/song_search_and_matching.md
  - research/notes/sync_playback_and_prior_art.md
  - research/notes/stack_hosting_offline_first.md
  - research/notes/copyright_and_legal.md
  - research/notes/midi_and_dj.md
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/reference
  - doctrack/status/active
  - doctrack/audience/agent
---
# Research Report Reference

Summary of "Sync the Clock, Never the Audio", the December 2026 research report for the listening app, and the eight topic notes behind it in the research notes folder.

## Main findings

- **Sync the timestamp, not the audio.** One room server stores "track X from source Y started at server time T"; each friend's browser plays it through its own official player (Spotify Web Playback SDK on their own Premium login, a visible YouTube embed, or the SoundCloud widget). This is also the lowest-risk copyright design.
- **Spotify serves at most six listeners.** The Personal tier allows the owner plus five allowlisted Premium users, and the Developer Policy bans playing one source to several listeners, so YouTube carries most of the room.
- **Ads and previews:** YouTube ads can't legally be blocked; the app re-syncs a listener after their ad. SoundCloud's API now needs a paid plan, so the keyless widget is the free route.
- **Search:** no free universal song search survives 2026 (Odesli's keyless API retired, Last.fm paid from December 2026). Build a small resolver: Deezer and MusicBrainz for catalogue and ISRC, plus spotDL-style scoring against YouTube "Topic" uploads. The sync proof of concept implements that scoring ([[decisions/adapted-spotdl-matching|Adapted spotDL Matching]]).
- **Stack:** a Vite and Svelte (or React) single-page app over WebSockets to one Cloudflare Durable Object per room; runs locally under wrangler and deploys to the free tier.
- **Later:** MIDI controllers as a room remote (no Web MIDI on Safari or iOS); "bring your own deck" as a live audio slot via Mixxx and Icecast or WebRTC. No browser can beatmatch DRM-protected or embedded audio.
- **Plan:** six phases from a YouTube-only prototype to MIDI and live decks.
- **Watch:** Spotify's new Developer Terms bind existing apps from 7 January 2027.

## Topic notes

| Note | Covers |
|------|--------|
| research/notes/spotify.md | Personal tier, 2026 endpoint changes, PKCE, Web Playback SDK |
| research/notes/youtube.md | IFrame player rules, Data API quotas, ads |
| research/notes/soundcloud_and_free_catalogs.md | SoundCloud API and widget, Deezer, MusicBrainz, other free catalogues |
| research/notes/song_search_and_matching.md | Cross-platform matching and search engines |
| research/notes/sync_playback_and_prior_art.md | Timestamp sync, drift thresholds, Plug.dj and successors |
| research/notes/stack_hosting_offline_first.md | Offline-first stack, free serverless hosting |
| research/notes/copyright_and_legal.md | Copyright risk by design |
| research/notes/midi_and_dj.md | Web MIDI, DJ software, live streaming |

## Related notes

- [[concepts/canonical-track-record|Canonical Track Record]]
- [[decisions/chose-two-spotify-read-routes|Chose Two Spotify Read Routes]]
- [[references/readme|README Reference]]
