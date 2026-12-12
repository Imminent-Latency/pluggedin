# pluggedin

A planned Plug.dj-style "listen together" app for friends. So far the repo holds the research (`research/`) and one proof of concept, `spotify-youtube-sync/`: a local Node app that copies Spotify playlists to YouTube one way. The listening app isn't built yet.

## Development

- `spotify-youtube-sync/` needs Node 22 or newer and has no build step. Run its tests with `cd spotify-youtube-sync && npm test`; they use mock services, never real accounts. `node test/extension-browser.mjs` is an optional extra test that needs Playwright.
- Never commit `.env` or the `data/` folder: they hold API keys and OAuth tokens.
- Keep the app bound to `127.0.0.1` and keep its Host, Origin and JSON checks; see `.doctrack/concepts/loopback-only-security.md`.
- Track data is normalized in `spotify-youtube-sync/src/spotify/normalize.js` and mirrored by the `compact` functions in the extension's `page-hook.js` and `background.js`. Change all three together.

<!-- doctrack:start -->
## Doctrack

This project maintains a codebase knowledge graph in `.doctrack/` (Obsidian vault).

### Before writing code
1. Read `.doctrack/_project.md` for project layout and feature/component map.
2. Run `doctrack docs <file>` or `doctrack search <query>` to load relevant feature/component notes.
3. Check `.doctrack/concepts/` and `.doctrack/decisions/` for cross-cutting patterns and rejected alternatives.

### After modifying code
1. Run `doctrack impact <file>` to identify affected vault notes.
2. Update impacted feature/component notes, interfaces, or decision records and refresh `last_updated`.
3. Rename notes safely with `doctrack mv <old> <new>` and verify with `doctrack validate --all`.

### CLI
- `doctrack coverage` — vault stats and undocumented files
- `doctrack refresh` — prioritized stale-doc plan
- `doctrack validate --all` — check file refs, wikilinks, tags, and Mermaid
<!-- doctrack:end -->
