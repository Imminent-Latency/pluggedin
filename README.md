# pluggedin

A Plug.dj-style "listen together" app for a small group of friends: a shared room, a DJ rotation, and everyone hearing the same track at the same time. It's meant to be free, open source and zero cost.

This repository starts with the research and a first proof of concept. The listening app itself isn't built yet.

## What's here

| Path | What it is |
|---|---|
| [`research/live-music-sharing-app-research.md`](research/live-music-sharing-app-research.md) | The research report (December 2026). It covers Spotify, YouTube and SoundCloud integration, song search and matching, synced playback, an offline-first stack with free serverless hosting, copyright risk, and later MIDI/DJ options, ending with a recommended stack and a phased plan. |
| [`research/notes/`](research/notes/) | The sourced notes behind the report, one file per topic. |
| [`spotify-youtube-sync/`](spotify-youtube-sync/) | Proof of concept: a one-way sync from Spotify playlists to YouTube, with a review page for uncertain matches and remembered picks. It reads Spotify either through the official Web API or through a browser extension that uses your logged-in web session (unofficial). Setup steps are in its README. |
| [`.doctrack/`](.doctrack/_project.md) | A knowledge base of the code and research, kept with [doctrack](https://github.com/liamstar97/doctrack) as an Obsidian vault. Start at `.doctrack/_project.md`. See [Doctrack](#doctrack) below. |
| [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) | Instructions for coding agents. `CLAUDE.md` only imports `AGENTS.md`. |
| [`.agents/skills/doctrack/`](.agents/skills/doctrack/), [`.claude/settings.json`](.claude/settings.json), [`.doctrack/hooks/session-start.sh`](.doctrack/hooks/session-start.sh) | The doctrack Agent Skill (v4.0.2), the Claude Code hooks that run doctrack, and the script that installs doctrack when a session starts. |

## Status

- **Research:** done as of December 2026. Some facts came from search excerpts because official pages couldn't be fetched; the report and notes flag which ones.
- **Sync proof of concept:** built and tested only against fake Spotify and YouTube servers, with 20 automated tests plus a browser test of the extension. It hasn't yet been run with real accounts. The checklist at the end of `spotify-youtube-sync/README.md` lists what to try first.

## Doctrack

The `.doctrack/` folder documents the sync proof of concept and summarizes the research as linked notes: its features, components, cross-cutting concepts, design decisions, interfaces, and guides for development and deployment. It's an [Obsidian](https://obsidian.md) vault kept with [doctrack](https://github.com/liamstar97/doctrack) v4.0.2, so you can open the folder in Obsidian or read the Markdown directly. Start at `.doctrack/_project.md`.

- **Install the CLI:** Claude Code sessions in this repo install it on their own (see the hooks below). Elsewhere, run `npx github:liamstar97/doctrack` once per machine from the repo root. It installs the `doctrack` and `doctrack-lsp` commands and refreshes the skill in `.agents/skills/doctrack/`.
- **Agent instructions:** `AGENTS.md` holds short project rules and doctrack's workflow (read the vault before changing code, update the notes after). `CLAUDE.md` contains only `@AGENTS.md`, so Claude Code reads the same file.
- **Claude Code hooks** (`.claude/settings.json`):
  - **Session start:** runs `.doctrack/hooks/session-start.sh`. If doctrack is missing, as in a fresh cloud session, it downloads the latest release with doctrack's `install.sh` (checksum-verified, binaries only) and adds it to `PATH` for the session. Then it prints a vault summary (`doctrack coverage`). It never fails the session: if the install can't happen (offline, say), it logs a line and carries on. Set `DOCTRACK_SKIP_INSTALL=1` to turn the install off, or `DOCTRACK_VERSION` to pin a release.
  - **After Claude writes or edits a note** in `.doctrack/`, that note is validated. This hook skips quietly when doctrack isn't installed.
- **Git hooks** aren't stored in the repo. Run `doctrack setup-hooks git` once in each clone to validate the vault before commits and merges, and to turn on doctrack's merge driver for vault notes (declared in `.doctrack/.gitattributes`). They skip quietly where doctrack isn't installed, and the merge driver then falls back to git's normal merge.
- **Checks:** `doctrack validate --all`, `doctrack refresh` (stale notes) and `doctrack coverage`. Two code files show as undocumented: `spotify-youtube-sync/src/cli.js` and `spotify-youtube-sync/extension/bridge.js`. They are documented, but doctrack links notes to named functions and these two files have none.
