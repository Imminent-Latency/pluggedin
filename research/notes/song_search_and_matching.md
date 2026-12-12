# Song Search, Music Metadata and Cross-Platform Track Matching (state as of 2026-12-12)

> Method note for the report writer: WebFetch was blocked for most hosts in this session (developer.spotify.com, songport.link, deezer, itunes, musicbrainz). Live API probes from the sandbox were also blocked. Findings therefore come from (a) web-search summaries of the cited pages and (b) **reading the actual source code** of spotDL (HEAD 2026-10-26, v4.6.0), beets (HEAD 2026-12-11) and idonthavespotify/IDHS (HEAD 2026-10-15), which were shallow-cloned through git. Where a claim is training knowledge and was not re-checked this session, it is labeled "(not re-verified)" or listed under Gaps.
>
> **Three big 2026 changes to flag right away:**
> 1. **Odesli/song.link's keyless public API has been retired** (announced May 2026; returning HTTP 401 `PUBLIC_API_ACCESS_DEPRECATED` from about Sept 2026). Many older tutorials that say "just call api.song.link" are now outdated.
> 2. **Last.fm API keys need a paid Pro subscription from 1 Dec 2026** for everything except scrobbling. That makes `track.getSimilar` and `track.search` no longer zero-cost.
> 3. **Spotify's Feb/Mar 2026 Development Mode changes**: search `limit` capped at 10, the batch tracks endpoint blocked, and the app owner must have Premium. ISRC (`external_ids`) was briefly listed as removed but **was reinstated in March 2026**.

## Q1. Search APIs compared: cost, auth, rate limits, CORS, data returned, terms, 2026 status

### Takeaway
For a zero-cost hobby app in Dec 2026, the best neutral catalog search is **Deezer's no-auth public API**. It has ISRCs, durations, artwork and 30 s previews, but no CORS, so call it through your own small server or proxy. Pair it with **Spotify search** for the Spotify-linked DJ (ISRC still returned, max 10 results in dev mode) and with **MusicBrainz** as the open, CC0-style backbone for ISRC lookups and links (1 req/s). iTunes Search works from the browser and needs no key, but returns no ISRC and its terms limit previews and artwork to promoting Apple. The YouTube Data API is a poor search backend: about 100 searches/day free. Last.fm is no longer free for metadata. Discogs and Genius are niche (vinyl data and lyrics links only).

### Cited Findings

**Comparison table (details and sources in the bullets below)**

| Service | Cost (Dec 2026) | Auth | Rate limit | Browser CORS | ISRC | Duration / artwork / preview | 2026 status / flags |
|---|---|---|---|---|---|---|---|
| Spotify Web API search | Free, but dev-mode app owner needs Premium | OAuth (client-credentials works for search) | Dynamic rolling window (not re-verified) | Yes, with token (not re-verified) | Yes (`external_ids.isrc`, kept after the March 2026 revert) | Yes / yes / `preview_url` removed for new apps since Nov 2024 (multi-get) | Search `limit` max 10 (was 50); batch `/tracks?ids=` blocked in dev mode |
| YouTube Data API v3 | Free quota | API key | 10,000 units/day; `search.list` = 100 units (~100 searches/day) | Yes (not re-verified) | No | Duration needs an extra `videos.list` call | Unchanged; quota is the constraint |
| Deezer public API | Free | None for catalog reads | ~50 req / 5 s (third-party reports) | **No CORS headers** (JSONP historically, unverified) | Yes on full track objects; undocumented `/track/isrc:XXXX` lookup | Yes / yes / 30 s MP3 previews | New app registration (for OAuth) closed since 2025; public reads still work |
| iTunes Search API | Free | None | ~20 calls/min (official guideline) | Reported `Access-Control-Allow-Origin: *` (single probe) | No (not re-verified) | Yes / yes / previews (promo-use only) | Legacy docs, no 2026 change found |
| Apple Music API | Needs Apple Developer membership (not re-verified) | Developer JWT | Undocumented | Yes (not re-verified) | Yes (`filter[isrc]`) | Yes / yes / previews | Not zero-cost |
| MusicBrainz | Free (non-commercial) | None, but a meaningful User-Agent is required | 1 req/s per IP | Yes, `ws/2` sends `*` (forum report) | Yes (`/isrc/{isrc}` lookup) | Length yes; artwork via Cover Art Archive; no preview | Stable; self-host mirror possible |
| Last.fm | **Pro (~€4.99/mo) for non-scrobble calls from 2026-12-01** | API key | Unpublished | n/a | No | Partial | **Breaking change Dec 2026** |
| Discogs | Free | Optional token | 60/min auth, 25/min unauth | Unverified | Rarely | Release-level data | Not useful for streaming matching |
| Genius | Free token | Bearer token | Unpublished | Unverified | No | Metadata + lyrics page URL; **no lyrics in API** | Lyrics only by scraping (ToS risk) |
| SoundCloud API | **Needs Artist Pro (paid) to register an app** (third-party reports) | OAuth 2.1 + PKCE; client-credentials for search | Rate-limited | n/a | No | Yes | Not zero-cost for search |

**Spotify Web API (search quality and ISRC only; access policy is covered by another researcher)**
- The February 2026 Web API changelog lowered GET /search `limit` from a max of 50 to 10 and the default from 20 to 5 for Development Mode apps — [Spotify changelog Feb 2026](https://developer.spotify.com/documentation/web-api/references/changes/february-2026)
- The February 2026 changelog listed track/album `external_ids` (which carries the ISRC) as removed. The **March 2026 changelog reverted this**: "previously marked as removed … but will continue to be available" — [Spotify changelog Mar 2026](https://developer.spotify.com/documentation/web-api/references/changes/march-2026); [rspotify issue #550](https://github.com/ramsayleung/rspotify/issues/550)
- Timing: Feb 11, 2026 for new dev-mode apps, Mar 9, 2026 for existing ones. Extended-quota apps are unaffected, and dev-mode app owners need an active Premium subscription — [Spotify Feb 2026 migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide)
- Dev-mode apps get 403 on the batch "Get Several Tracks" (`/v1/tracks?ids=`) endpoint. The single-track endpoint still works and still returns ISRCs — [kellnerd/harmony issue #291](https://github.com/kellnerd/harmony/issues/291)
- Search supports field filters `album, artist, track, year, upc, tag:hipster, tag:new, isrc, genre`, and `isrc` works when searching tracks — [Spotify Search reference](https://developer.spotify.com/documentation/web-api/reference/search)
- Search quality caveats from developer forums: some ISRCs return empty `items`, only one ISRC per request (`OR` fails), and combining an invalid `isrc:` with `track:`/`artist:` returns nothing instead of falling back. Quoting the ISRC was suggested as a workaround (anecdotal) — [Spotify community: ISRC search not working all the time](https://community.spotify.com/t5/Spotify-for-Developers/API-ISRC-search-not-working-all-the-times/td-p/5031642); [Spotify community: not receiving results by ISRC](https://community.spotify.com/t5/Spotify-for-Developers/Not-receiving-results-when-searching-by-ISRC/m-p/6534176/highlight/true)
- Nov 27, 2024: Spotify removed Related Artists, Recommendations, Audio Features, Audio Analysis, Featured/Category playlists, 30 s `preview_url` in multi-get (SimpleTrack) responses, and algorithmic/editorial playlists for new apps (historical, still in force) — [Spotify developer blog 2024-11-27](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api); [TechCrunch](https://techcrunch.com/2024/11/27/spotify-cuts-developer-access-to-several-of-its-recommendation-features)

**YouTube Data API v3 (brief)**
- Default allocation is 10,000 units/day, and `search.list` costs 100 units. The official page also describes a default allocation of "100 search.list calls" per day. Each extra results page costs again, and quota resets at midnight PT. The page was last updated 2025-08-21, with no 2026 change found — [Google: YouTube Data API quota costs](https://developers.google.com/youtube/v3/determine_quota_cost)
- IDHS (an open-source link converter) needs a `YOUTUBE_API_KEY` for its YouTube adapter — [sjdonado/idonthavespotify README](https://github.com/sjdonado/idonthavespotify)
- Unofficial routes: public Invidious/Piped instances collapsed in 2026 because of YouTube IP blocking. One 2026 source says Invidious public instances fell to about 3, and Piped `/streams` gets `LOGIN_REQUIRED`. These are low-quality sources that contradict each other — [sumguy.com 2026 status](https://sumguy.com/invidious-piped-redlib-nitter-2026/); [selfhosting.sh comparison](https://selfhosting.sh/compare/invidious-vs-piped/)
- spotDL (v4.6.0, Oct 2026) still depends on the unofficial `ytmusicapi>=1.12.1,<2` to search YouTube Music without an API key — [spotDL pyproject.toml](https://github.com/spotDL/spotify-downloader/blob/master/pyproject.toml)

**Deezer public API**
- Catalog reads (search, track, artist, album) need no key. OAuth is only needed for user libraries and playlist writes — [musicapi.com: Deezer API 2026](https://musicapi.com/blog/deezer-api-developers-build-music-features-2026); [freeapi.watch: Deezer](https://freeapi.watch/deezer/)
- Rate limit is reported as about 50 requests / 5 seconds. Sources disagree on scope (per IP vs per endpoint/token), and quota exhaustion can come back as **HTTP 200 with a JSON `error` object (code 4)**, so check the body — [musicapi.com: Deezer endpoints/auth](https://musicapi.com/blog/deezer-api-developers-endpoints-auth-integration-patterns); [freeapi.watch: Deezer](https://freeapi.watch/deezer/)
- **CORS:** the most recent third-party source says there are no CORS headers, so browser `fetch` fails and a server proxy is needed. JSONP (`output=jsonp`) is an old workaround that was not verified for 2026 — [musicapi.com: Deezer endpoints/auth](https://musicapi.com/blog/deezer-api-developers-endpoints-auth-integration-patterns)
- `/track/isrc:<ISRC>` is undocumented and returns **one** track for the ISRC. Some ISRCs map to several Deezer tracks, so it may not return all of them (thread ~4.5 years old; no newer confirmation found) — [Deezer community: search all tracks by ISRC](https://en.deezercommunity.com/features-feedback-44/api-search-for-all-tracks-by-isrc-74109)
- New app registration: developer reports say Deezer suspended new app creation in 2025 "indefinitely" over ToS abuse, still closed in 2026. These are secondhand, not official, and they only matter for OAuth features, not public catalog reads — [Deezer community thread](https://en.deezercommunity.com/other-devices-49/impossible-de-creer-une-app-migration-spotify-vers-deezer-pour-un-projet-de-decouvert-et-jeux-musicaux-82752); [BobMoonbird/true-library issue #34](https://github.com/BobMoonbird/true-library/issues/34)
- Deezer's developer guidelines point to the Terms of Use and a limits table. The caching rules could not be read in this session — [Deezer developer guidelines](https://developers.deezer.com/guidelines)
- IDHS uses Deezer's "Official API" as a destination and **takes the ISRC from a verified Deezer match** to drive its MusicBrainz fallback — [IDHS README / docs/architecture.md](https://github.com/sjdonado/idonthavespotify)

**iTunes Search API / Apple Music**
- No auth. Apple documents "approximately 20 calls per minute (subject to change)" and points heavy users to the Enterprise Partner Feed — [Apple iTunes Search API docs](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/Searching.html)
- Terms: promotional content (previews, album art) may only be used to promote store content, not "for entertainment purposes" — [Apple iTunes Search API docs](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/Searching.html). Streaming iTunes previews as the room's playback would conflict with this.
- A third-party probe reported `access-control-allow-origin: *` on responses, and an anecdotal soft limit of ~300–350 req/min before 429s. Both are single, unofficial observations — [Podchaser article](https://www.podchaser.com/articles/api/itunes-search-api-rate-limit); [Extenify guide](https://extenify.app/blog/itunes-search-api)
- The Apple Music API (not iTunes Search) supports ISRC lookup via `catalog/{storefront}/songs?filter[isrc]=…`. Forum reports say some ISRCs return nothing — [Apple Music API: Songs](https://developer.apple.com/documentation/applemusicapi/songs-api.md); [Apple dev forum thread 119222](https://developer.apple.com/forums/thread/119222)

**MusicBrainz (+ Cover Art Archive), ListenBrainz**
- Non-commercial use is free and no API key is needed, but you "must have a meaningful user-agent string". Lookups exist by `isrc`, `discid` and `iswc` (`/ws/2/isrc/<isrc>` returns recordings) — [MusicBrainz API docs](https://musicbrainz.org/doc/MusicBrainz_API)
- Hard limit of about 1 request/second per source IP, regardless of auth. Excess requests get 503 — [MusicBrainz API / Rate Limiting](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting); [slskd-mcp issue #3](https://github.com/xandreiAThome/slskd-mcp/issues/3)
- Default library user agents (python-requests, axios, Go-http-client) are reported to be blocked (third-party, vendor-authored) — [Sonovault MusicBrainz guide](https://sonovault.now/resources/musicbrainz-api-alternative)
- CORS: a forum user reports `ws/2` returns `Access-Control-Allow-Origin: *`, with no JSONP support — [MetaBrainz community thread](https://community.metabrainz.org/t/does-musicbrainz-api-support-jsonp/26144). Browsers cannot set `User-Agent` from JS, so proxying through your server with a proper UA is the safe pattern.
- Self-hosted mirror (official `musicbrainz-docker`): the current README recommends **16 threads / 16 GB RAM / 350 GB disk with indexed search**, or **2 threads / 4 GB RAM / 100 GB without search**. Replication runs as a daily cron, and live search-index updates on mirrors are "experimental" — [metabrainz/musicbrainz-docker](https://github.com/metabrainz/musicbrainz-docker). Older READMEs quoted 150 GB / 60 GB — [beets discussion #4121](https://github.com/beetbox/beets/discussions/4121)
- IDHS uses MusicBrainz `GET /isrc/{isrc}?inc=url-rels&fmt=json` to fetch "every recording sharing the ISRC, with their URL relations, in one request". It treats an unknown ISRC (404) as an empty result and caches it only briefly "because MusicBrainz keeps gaining them" — [IDHS src/services/musicbrainz.ts](https://github.com/sjdonado/idonthavespotify)
- ListenBrainz: see Q6 (recommendations). Results are MBID-based.

**Last.fm, Discogs, Genius**
- **Last.fm Pro requirement:** Last.fm announced on 18 Nov 2026 that API key owners need Last.fm Pro from **1 Dec 2026**. New keys need Pro, and existing keys without Pro stop working for non-scrobble calls — [home-assistant/core issue #194071](https://github.com/home-assistant/core/issues/194071); [music-assistant discussion #7166](https://github.com/orgs/music-assistant/discussions/7166); [Cory Dransfeldt](https://www.coryd.dev/posts/2026/what-to-do-now-that-lastfm-is-going-to-charge-for-api-access)
- Partial reversal about a week later: scrobbling (`track.scrobble`, `track.updateNowPlaying`, `track.removeNowPlaying`, auth) stays free for **existing** keys. Everything else (including `track.getSimilar`, `track.search`, `user.getRecentTracks`) and **creating a new key** need Pro — [linuxundich.de: scrobbling without Pro](https://linuxundich.de/en/lastfm-scrobbling-without-pro-api/); [navidrome/website PR #579](https://github.com/navidrome/website/pull/579); [Max Glenister blog](https://blog.omgmog.net/post/lastfm-api-rug-pull-and-the-now-playing-service-i-built-instead/)
- Pro price reported as €4.99/month or €49.99/year (~$5/month) — [search summaries of the sources above; exact official price not verified]
- Last.fm API ToS: data may be used only for **non-commercial purposes**, and commercial use needs a separate agreement — [Last.fm API Terms of Service](https://www.last.fm/api/tos)
- Discogs: limits are per source IP, 60 req/min authenticated and 25 req/min unauthenticated (moving 60 s window, 429 on excess). The ToS prohibits getting around limits with extra keys — [apis.io Discogs rate limits](https://apis.io/rate-limits/discogs/discogs-rate-limits/); [Discogs API Terms](https://support.discogs.com/hc/en-us/articles/360009334593)
- Genius: the official API returns song metadata and URLs but **no lyrics** (legal restrictions). Libraries such as lyricsgenius scrape song pages, which "may violate Genius' terms of service". Search needs a free client access token, and `api.genius.com/search` returns the first 10 hits — [lyricsgenius docs](https://lyricsgenius.readthedocs.io/en/stable/reference/genius.html); [geniURL](https://github.com/Sv443/geniURL)

**SoundCloud (search only, briefly)**
- The API uses OAuth 2.1 with PKCE. The client-credentials flow covers public resources (search, playback, URL resolution) — [SoundCloud API guide](https://developers.soundcloud.com/docs/api/guide)
- App registration reportedly requires a paid **Artist Pro** subscription. Self-service registration was reportedly reopened on 18 May 2026 for Artist Pro subscribers (third-party, not confirmed from official page) — [musicapi.com: SoundCloud API key 2026](https://musicapi.com/blog/soundcloud-api-key); [crawlfeed.dev](https://crawlfeed.dev/blog/soundcloud-api)
- IDHS's SoundCloud destination lookup uses "public search pages" (scraping), not the API — [IDHS README](https://github.com/sjdonado/idonthavespotify)

### Inferences
- Deezer is the best "neutral" search and ISRC bridge for friends without Spotify: free, no key, ISRC, duration, preview. The lack of CORS just means routing it through the room server (local laptop server now, a serverless function later). With 5–20 users, the ~50 req/5 s budget is far above need.
- Spotify search is still usable for the Spotify-linked DJ, but design for **10 results max** and **one track per lookup call** (no batch). Spotify's churn in 2024–2026 argues for keeping Spotify as a *destination* plus one search option, not the system's backbone.
- The YouTube Data API's ~100 searches/day free makes it a last-resort fallback. Cache every resolved YouTube ID.
- Last.fm has dropped out of the "zero cost" set as of 1 Dec 2026, unless someone in the group already pays for Pro.
- SoundCloud search is effectively not zero-cost. Treat SoundCloud as "DJ pastes a SoundCloud URL", played via the embed widget. The widget is out of scope here and covered by the playback researcher.

### Gaps
- Could not confirm Deezer's caching/data-retention rules or the exact current rate limit from official pages (fetch blocked).
- iTunes Search API: whether it returns an ISRC was not re-verified. From training knowledge it does not; Apple Music API does.
- Whether the Apple Music API developer token needs the paid Apple Developer Program was not re-verified this session (training knowledge says yes, ~$99/yr).
- Spotify Web API CORS and exact rate-limit numbers were not re-verified. Spotify ToS on caching is for the Spotify-policy researcher.
- Cover Art Archive CORS and limits were not verified this session.

## Q2. Cross-platform link resolvers: Odesli/song.link, Songwhip, Tune My Music, Soundiiz, open-source equivalents

### Takeaway
**Do not build on Odesli in Dec 2026.** Its keyless `v1-alpha.1` API was retired in mid-2026 and now returns 401, and keys must be requested by email with no guarantee they are issued. Songwhip's status is unclear (likely dead). Soundiiz has no public API, and Tune My Music's API creates share links rather than resolving tracks. The practical "open-source Odesli" is **idonthavespotify (IDHS, MIT, self-hostable)**. It is a good reference design, but its Spotify adapter uses Spotify's internal web-player GraphQL, which is a ToS and brittleness risk. The best plan for this project is to build its own small resolver (Q3) on official APIs plus a cache.

### Cited Findings
- **Odesli retirement timeline (third-party):** Linktree/Odesli announced on 21 May 2026 that the `v1-alpha.1` namespace (api.song.link / api.odesli.co) would be retired on **31 July 2026**, with requests expected to return 410. In practice the API returned **HTTP 401 `PUBLIC_API_ACCESS_DEPRECATED`** on 22 Sept 2026, and the song.link website still works. The source is **SongPort, a competitor building an alternative**, so it may be biased — [SongPort: "The song.link API is dead"](https://songport.link/blog/song-link-api-shutdown)
- The odesli.js v2.0.0 release notes give 31 July 2026 as the retirement date and say an API key is now mandatory — [MattrAus/odesli.js v2.0.0](https://github.com/MattrAus/odesli.js/releases/tag/v2.0.0)
- A keyless call failed with 401 on 3 Oct 2026, and the advice is to email developers@song.link for a key — [Packagist omnisong/odesli](https://root.packagist.org/packages/omnisong/odesli). One GitHub PR says Odesli **no longer issues general keys** (unconfirmed) — [search summary of PRs below]
- Conflicting data points: an API directory saw HTTP 200 on 12 Aug 2026 — [Jentic Odesli listing](https://jentic.com/apis/odesli.co/odesli). An earlier SongPort test (21 July 2026) found the API up but missing Apple Music and YouTube links — [SongPort: Odesli API alternative](https://songport.link/blog/odesli-api-alternative). A 401 was reported again on 6 Dec 2026 (per search summary).
- Projects are actively removing Odesli: "fix: replace retired Odesli API…", "Remove retired Odesli API…", "replace the dead Odesli API with SongPort" — [vinyv/whatsapp-sticker PR #3](https://github.com/vinyv/whatsapp-sticker/pull/3); [sammartinez/crossplay PR #5](https://github.com/sammartinez/crossplay/pull/5); [EdgarLefevre/SongLink_Discord_Bot PR #1](https://github.com/EdgarLefevre/SongLink_Discord_Bot/pull/1)
- Commercial replacements are appearing: SongPort and MusicLink (musiclink.one) advertise APIs. Free-tier terms were not verified — [MusicLink](https://musiclink.one/); [SongPort blog](https://songport.link/blog)
- **Songwhip:** no reliable confirmation of status. A blog-style Peerlist article talks about "Songwhip's shutdown" without a date, while directory listings still describe it as active (possibly stale) — [Peerlist article](https://peerlist.io/abishekmas0708/articles/what-songwhips-shutdown-taught-independent-artists-about-aud); [AlternativeTo: Songwhip](https://alternativeto.net/software/songwhip/about)
- **Tune My Music** has a REST API (`POST /v2/api/share-music`, bearer key) that takes playlist/track data and returns a share link. Pricing, limits and covered services were not visible — [Tune My Music API](https://www.tunemymusic.com/developers/api)
- **Soundiiz:** no public developer API found. Its partners page describes its own internal integrations with 40+ platforms — [Soundiiz partners](https://soundiiz.com/partners.md)
- **IDHS (sjdonado/idonthavespotify)**, read from source and dated 2026-10-15:
  - Converts a streaming link into links on other platforms (tracks, albums, artists, podcasts; no playlists). It is a Bun/TypeScript server with a search API, deployable as a single executable or Docker, and its public instance runs on Cloudflare Workers — [IDHS README](https://github.com/sjdonado/idonthavespotify)
  - Pipeline: "Source link → parser → metadata and search query → adapters → destination links". Adapters return `isVerified` (strong match) and `notAvailable` (score too low) — [IDHS README](https://github.com/sjdonado/idonthavespotify)
  - Destinations and methods: Spotify (web player GraphQL), YouTube Music (YouTube search with API key), Apple Music (catalog search), Deezer (official API), SoundCloud (public search pages), Qobuz, Bandcamp, Pandora, JioSaavn, Tidal (MusicBrainz fallback), Invidious (derived from the YouTube result) — [IDHS README](https://github.com/sjdonado/idonthavespotify)
  - **Spotify via an anonymous token** refreshed through "a TOTP flow that reads the player bundle's secret; no Spotify developer account is required". This bypasses the official API — [IDHS README](https://github.com/sjdonado/idonthavespotify)
  - Matching: Dice-coefficient similarity (`string-similarity.compareTwoStrings`) on a cleaned, lower-cased "title artist" query. Score ≥ **0.7** gives "verified", and score < **0.3** gives "not available" — [IDHS src/utils/compare.ts and src/config/constants.ts](https://github.com/sjdonado/idonthavespotify)
  - Licensed MIT and self-hostable via Docker — [AlternativeTo: I Don't Have Spotify](https://alternativeto.net/software/i-don-t-have-spotify/about)

### Inferences
- Odesli was historically the "easy button" for this exact use case. Its retirement is the single most important "outdated" flag for this topic: any 2023–2025 blog post recommending it is now stale.
- IDHS's architecture (parser → normalized metadata → per-platform adapters with verified/not-available flags, ISRC-via-Deezer → MusicBrainz url-rels fallback, short negative caching) is a good template. For this project, copy the *design*, but use the official Spotify Web API with the owner's token instead of its web-player GraphQL scraping.

### Gaps
- No official Odesli/Linktree statement could be fetched. Whether Odesli still issues free keys to hobby projects is unknown; emailing developers@song.link is the only way to find out.
- Historical (pre-2026, training knowledge, not re-verified): the keyless Odesli API allowed about 10 requests/minute, with higher limits via an emailed key.
- Songwhip's exact shutdown date is unconfirmed.

## Q3. Matching pipeline: ISRC-first, fuzzy title/artist plus duration, version handling, and how open-source tools pick the right YouTube video

### Takeaway
Use a **tiered resolver**:
1. **Exact platform ID** if the listener's platform is the source.
2. **ISRC match** on the destination (Spotify `isrc:` search; YouTube Music ISRC search; Deezer `/track/isrc:`; MusicBrainz `/isrc` → url-rels).
3. **Fuzzy match**: normalized title and artist plus duration tolerance, with version-keyword penalties.
4. **Human confirmation** when confidence is low.

spotDL (the most battle-tested Spotify→YouTube matcher) does exactly this. It tries ISRC search on YouTube Music first. Then it scores candidates with rapidfuzz on slugified names (name ≥ 60, artist ≥ 70), penalizes "remix/live/remaster/cover…" words absent from the original, and applies an exponential duration score that hard-rejects results more than ~14 s off. It prefers YouTube Music "song" results (official audio/Art Tracks) over videos.

### Cited Findings
**spotDL (spotDL/spotify-downloader v4.6.0, HEAD 2026-10-26; read from source)**
- The YouTube Music provider sets `SUPPORTS_ISRC = True` and searches with filters `songs` and `videos` (limit 50 each). A result is "verified" when YTM's `resultType == "song"`. The plain YouTube provider has `SUPPORTS_ISRC = False` — [spotdl/providers/audio/ytmusic.py, youtube.py](https://github.com/spotDL/spotify-downloader/tree/master/spotdl/providers/audio)
- ISRC first: when the song has an ISRC, spotDL searches YTM for the ISRC string. If exactly **one verified** result comes back, it is returned immediately. Otherwise ISRC results are scored and the best is returned if its score is **> 80**. Then a normal title/artist search runs, and any result whose URL also appeared in the ISRC results wins — [spotdl/providers/audio/base.py](https://github.com/spotDL/spotify-downloader/blob/master/spotdl/providers/audio/base.py)
- Final selection: return a verified result with score ≥ 80; otherwise the highest score. Views are used as a weighting/tie-breaker in `get_best_result` — [spotdl/providers/audio/base.py](https://github.com/spotDL/spotify-downloader/blob/master/spotdl/providers/audio/base.py)
- Scoring in `order_results`, from [spotdl/utils/matching.py](https://github.com/spotDL/spotify-downloader/blob/master/spotdl/utils/matching.py):
  - Strings are `slugify`'d (lowercase, transliterated, hyphenated) and compared with `rapidfuzz` `ratio`.
  - **Forbidden words**: `bassboosted, remix, remastered, remaster, reverb, bassboost, live, acoustic, 8daudio, concert, acapella, slowed, instrumental, cover, karaoke`. Each forbidden word in the candidate that is *not* in the Spotify title subtracts **15** from name match.
  - Skip if name match ≤ **60**; skip if artist match < **70** (with several "fixup" heuristics for channel names / artists embedded in titles).
  - For verified non-ISRC results with an album, album match is averaged in.
  - **Time match** = `100 × exp(−0.1 × |Δseconds|)`. Skip if < 25 (Δ > ~13.9 s). Skip if < 50 (Δ > ~6.9 s) while the average match is < 75. Time is averaged into the score when the average is ≤ 85 or for non-ISRC results.
  - An explicit/clean mismatch subtracts **5**.

**beets autotagger (beetbox/beets HEAD 2026-12-11; read from source)**
- Track-level distance weights: `track_title 3.0, track_artist 2.0, track_length 2.0, track_index 1.0, track_id 5.0, medium 1.0`. Length difference counts only beyond `track_length_grace: 10` s and saturates at `track_length_max: 30` s. Recommendation thresholds are `strong_rec_thresh 0.04` and `medium_rec_thresh 0.25` — [beets/config_default.yaml](https://github.com/beetbox/beets/blob/master/beets/config_default.yaml); [beets/autotag/distance.py](https://github.com/beetbox/beets/blob/master/beets/autotag/distance.py)
- String distance: `unidecode` → lowercase/alphanumeric → normalized **Levenshtein** (jellyfish). Leading "the/a/an" handling, `&`→`and`, and reduced weights for parts of the string: `^the ` 0.1, `(ep|single)` 0.0, `feat./ft./featuring …` 0.1, `(…)` 0.3, `[…]` 0.3, `pt./part …` 0.2 — [beets/autotag/distance.py](https://github.com/beetbox/beets/blob/master/beets/autotag/distance.py)

**IDHS (link-converter approach)**
- Simple Dice similarity on "title artist" with a 0.7 verified / 0.3 reject threshold. For Tidal it uses the **ISRC from a verified Deezer match** → MusicBrainz recordings sharing that ISRC → their streaming URL relations. Title/artist search is the backup, with a ~3 s budget, which "avoids picking an arbitrary recording from many equal-score title matches" — [IDHS docs/architecture.md, src/utils/compare.ts](https://github.com/sjdonado/idonthavespotify)

**ISRC caveats**
- One ISRC can map to multiple tracks on a service, and Deezer's `/track/isrc:` returns only one — [Deezer community thread](https://en.deezercommunity.com/features-feedback-44/api-search-for-all-tracks-by-isrc-74109)
- Spotify ISRC search sometimes returns empty — [Spotify community](https://community.spotify.com/t5/Spotify-for-Developers/API-ISRC-search-not-working-all-the-times/td-p/5031642). The Apple Music API also misses some ISRCs — [Apple dev forum 119222](https://developer.apple.com/forums/thread/119222)

### Inferences
Recommended pipeline for this app (synthesized from the code above):

1. **Canonical TrackRef at queue time.** Store `{isrc?, title, artists[], album?, duration_ms, explicit?, source:{platform, id/url}}`. If the DJ picked from Spotify or Deezer you get an ISRC for free. If they pasted a YouTube or SoundCloud link, try to *enrich* by searching Deezer (no auth) with the cleaned title/artist, and take its ISRC only if the fuzzy score and duration agree.
2. **Normalize** before comparing (beets/spotDL style):
   - unidecode, lowercase, strip punctuation, `&`→`and`;
   - move `feat./ft.` artists out of the title into the artist list;
   - strip YouTube noise: `(Official Video)`, `(Official Audio)`, `[HD]`, `(Lyrics)`, `- Topic` channel suffix, `VEVO`;
   - split off the "version" suffix (text in `()`/`[]` or after ` - `).
3. **Per-destination resolution order:**
   - **Spotify listeners:** existing Spotify ID → `q=isrc:XXXX` (handle empty) → `q=track:"…" artist:"…"` (≤10 results) → fuzzy score.
   - **YouTube listeners:**
     - cached ID first;
     - then YT Music ISRC search via ytmusicapi (server-side, unofficial);
     - then YT Music `songs` search scored spotDL-style (prefer `resultType=song`, i.e. Art Tracks/"Topic" uploads whose duration matches the master);
     - then YT Music `videos`;
     - last, the YouTube Data API `search.list` (100 units, `videoCategoryId=10` music; not re-verified) only on a cache miss.
   - **Deezer as a pivot:** `/track/isrc:XXXX` for exact match, and to get an ISRC when the source lacks one.
   - **MusicBrainz as a pivot:** `/isrc/{isrc}?inc=url-rels` can yield curated Spotify/YouTube/Deezer/SoundCloud URLs (sparse but exact).
4. **Scoring:** `0.4·title + 0.35·artist + 0.25·duration`, where duration is `exp(−0.1·|Δs|)` (spotDL) or a beets-like 10 s grace. Hard-reject if title < 60, artist < 70, or |Δ| > ~14 s. Add +bonus for ISRC equality or "official/verified" results.
5. **Version handling:** compute version tags on both sides (`remix, live, acoustic, instrumental, cover, karaoke, slowed/sped up, nightcore, remaster(ed) [year], radio edit, extended, demo, mono/stereo, re-recorded/"Taylor's Version"`). Tag present on one side only gets a **heavy penalty** (spotDL uses −15 each) for remix/live/cover/karaoke/slowed. Remaster or radio edit gets a **light penalty**: acceptable fallback, since remasters often carry different ISRCs and slightly different durations.
6. **Confidence bands:**
   - ≥ 85 or ISRC-exact → auto-play.
   - 70–85 → auto-play but show "matched to X ✎" so a listener can fix it.
   - < 70 → show top 3 candidates to the listener, or fall back to the YouTube embed for everyone.
   - Persist human corrections as `verified_by_user=true` in the cache so the room learns.
7. Keep the DJ's original source available as a universal fallback. A YouTube embed works for everyone, and a SoundCloud widget plays without a key.

### Gaps
- No published accuracy benchmarks (precision/recall) for spotDL or IDHS matching were found.
- ytmusicapi's current reliability against YouTube's 2026 anti-bot measures was not verified (no direct 2026 source found). spotDL still ships it as a dependency in Oct 2026.
- The YouTube Data API `videoCategoryId=10` filter and `videos.list` duration call are training knowledge, not re-verified.

## Q4. Self-hosted local search index: worth it, and which is the smallest zero-cost offline option?

### Takeaway
Yes, keep a small local index, but not a search *server*. The dataset (resolved-track cache, room history, friends' favorites) will be thousands of rows, not millions. The smallest zero-cost options that work offline are **SQLite with FTS5** on the room server (one file, also the cache/source of truth) plus optionally **MiniSearch** (~6 kB gzipped) in the browser for instant typeahead. Meilisearch and Typesense are overkill: extra daemons, and Typesense holds the index in RAM.

### Cited Findings
- MiniSearch is about 5.9 kB gzipped (v7.2.0) vs FlexSearch about 17.5 kB gzipped (v0.8.2) in one side-by-side listing — [devpick: flexsearch vs minisearch](https://devpick.pages.dev/flexsearch-vs-minisearch)
- Another guide lists FlexSearch at ~6 KB (light web bundle) and Orama at ~22 kB. Orama includes faceting, filtering and an optional vector plugin. Sizes vary by build and measurement — [PkgPulse: Fuse.js vs FlexSearch vs Orama 2026](https://www.pkgpulse.com/guides/fusejs-vs-flexsearch-vs-orama-client-side-search-2026)
- sqlite-wasm runs fully client-side, persisted via OPFS, and includes FTS5. A claimed ~20 ms over 50k docs comes without methodology — [client-side SQLite FTS5 search](https://loke-dev-lokedevs-projects.vercel.app/blog/client-side-sqlite-fts5-search). The `opfs-sahpool` VFS is recommended for multi-tab safety — [forge-orm BROWSER.md](https://raw.githubusercontent.com/johnsonfash/forge-orm/HEAD/docs/BROWSER.md)
- FTS5 has no built-in typo tolerance, whereas Meilisearch and Typesense do. Typesense keeps its whole index in RAM and recommends 2–3× RAM vs searchable field size — [DEV: Typesense vs Meilisearch 2026](https://dev.to/pickuma/typesense-vs-meilisearch-in-2026-self-hosted-search-compared-5em3); [Meilisearch comparison page (vendor)](https://www.meilisearch.com/docs/resources/comparisons/typesense.md)
- IDHS uses an in-memory TTL cache keyed per lookup (e.g. `mb:isrc:<ISRC>`), with a configurable expiry — [IDHS src/services/cache.ts, musicbrainz.ts](https://github.com/sjdonado/idonthavespotify)

### Inferences
- Suggested schema (SQLite):
  - `tracks(canonical_key PK, isrc, title, artists, album, duration_ms, artwork_url, created_at)`
  - `platform_ids(canonical_key, platform, platform_id, confidence, method[id|isrc|fuzzy|user], verified_by_user, resolved_at, last_ok_at)`
  - `plays(room, canonical_key, dj, played_at, woots, mehs)`
  - `favorites(user, canonical_key)`
  - an FTS5 virtual table over title/artists/album
- Search UI flow: query the local FTS5 first ("songs we've played before") and show those instantly. Then fan out to Deezer/Spotify for new results. This also cuts external API calls and helps with the YouTube quota.
- MiniSearch in the browser is optional: ship a JSON snapshot of the room's history to clients for offline typeahead. Orama only makes sense if faceting/vector search is wanted. For the later serverless move, SQLite-compatible hosted DBs keep the same schema (whether a given host supports FTS5 was not verified).
- Use trigram or prefix FTS5 queries, plus a normalized "search_key" column (unidecode, lowercase), to get reasonable fuzzy behavior without typo tolerance.

### Gaps
- No authoritative, same-methodology bundle-size measurements for MiniSearch, Orama and FlexSearch (2026 numbers conflict).
- Whether specific serverless SQLite hosts (e.g. Cloudflare D1, Turso/libSQL) support FTS5 was not verified this session.

## Q5. Audio fingerprinting (AcoustID / Chromaprint)

### Takeaway
Only relevant if friends play **local files**. Chromaprint plus the AcoustID lookup can identify a file and yield MusicBrainz recording IDs, and from those ISRCs, so the file can be matched to Spotify/YouTube. It is free for non-commercial use with an API key. It is not useful for streaming sources, since you cannot fingerprint Spotify streams.

### Cited Findings
- AcoustID provides a crowdsourced fingerprint database, free for non-commercial use, with commercial plans via AcoustID OÜ — [apis.io: AcoustID](https://apis.io/providers/acoustid/)
- The pyacoustid client throttles to 3 requests/second (`REQUEST_INTERVAL = 0.33`). This is a client-side choice, not a documented server limit — [pyacoustid source (Debian)](https://sources.debian.org/src/pyacoustid/1.3.0-3/acoustid.py)

### Inferences
- If local-file DJing is ever added: run `fpcalc` (Chromaprint) on the DJ's machine → AcoustID lookup → MBID → MusicBrainz `isrcs` → the same ISRC-first resolver from Q3. Otherwise skip fingerprinting entirely.

### Gaps
- No official AcoustID server-side rate-limit page was retrieved.

## Q6. Recommendation / discovery for "autoplay when the queue is empty"

### Takeaway
Spotify Recommendations and Related Artists are unavailable to new apps (since Nov 2024), and Last.fm `track.getSimilar` now needs a paid Pro key (since Dec 2026). The zero-cost options in Dec 2026 are:
1. **Room-local autoplay** from history/favorites weighted by woots. No API, works offline, and fits a friends' room best.
2. **Deezer artist radio / related artists** (no auth).
3. **ListenBrainz LB Radio** (free, open, MBID-based).

Results from (2) and (3) then go through the Q3 resolver.

### Cited Findings
- Spotify removed Recommendations, Related Artists, Audio Features and algorithmic playlists for apps without prior extended access on Nov 27, 2024 — [Spotify developer blog](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api)
- Last.fm non-scrobble API calls (which include `track.getSimilar`) need the key owner to have Pro from 1 Dec 2026 — [navidrome/website PR #579](https://github.com/navidrome/website/pull/579); [linuxundich.de](https://linuxundich.de/en/lastfm-scrobbling-without-pro-api/). Projects are already switching radio features from Last.fm to ListenBrainz ("Last.fm key now needs Pro") — [magic-lists-for-navidrome issue #65](https://github.com/DavidWinterbottom-2/magic-lists-for-navidrome/issues/65)
- `track.getSimilar` is documented as "similar tracks … based on listening data" (historical capability; now Pro-gated) — [apis.io Last.fm Track API](https://apis.io/apis/lastfm/lastfm-track-api/)
- Deezer exposes `/artist/{id}/related` and `/artist/{id}/radio` (algorithmically selected tracks for an artist's radio), plus `/radio` endpoints — [apis.io Deezer Artist API](https://apis.io/apis/deezer/deezer-artist-api/); [minim Deezer RadiosAPI docs](https://minim.readthedocs.io/en/dev/api-ref/minim.api.deezer.RadiosAPI.html)
- ListenBrainz: `GET /1/lb-radio/artist/(seed_artist_mbid)` returns recordings from similar artists. Parameters are `max_similar_artists`, `max_recordings_per_artist` and `mode` (`easy|medium|hard`), and each entry has a recording MBID and similar-artist MBID — [ListenBrainz API docs (core)](https://listenbrainz.readthedocs.io/en/latest/users/api/core.html)
- `GET /1/explore/lb-radio` (prompt-based playlist) reportedly answers 401 without a user token. Labs endpoints (`labs.api.listenbrainz.org/similar-recordings`, similar-artists) are experimental and undocumented — [labs.api.listenbrainz.org](https://labs.api.listenbrainz.org/similar-recordings); [kurtlieber/haystack PR #23](https://github.com/kurtlieber/haystack/pull/23); [Virel0/Melete PR #384](https://github.com/Virel0/Melete/pull/384)
- One project falls back to `GET /1/lb-radio/tags` when artist radio is empty — [search summary of 2026 GitHub projects; same sources as above]

### Inferences
- Suggested autoplay order:
  1. Weighted random from **room history + favorites** (tracks with more woots and not played in the last N hours). Zero calls, already resolved for every platform, and the most "Plug.dj-like".
  2. **Deezer `/artist/{id}/radio`** seeded from the last 1–3 played tracks' artists. Results carry ISRCs, so they flow cheaply into the Spotify/YouTube resolver.
  3. **ListenBrainz LB Radio** by artist MBID. You need an MBID first (MusicBrainz ISRC lookup), and results are MBIDs that need MusicBrainz → ISRC/title → resolver, so this is heavier but fully open.
  4. Optionally, YouTube Music "radio"/watch-playlist via ytmusicapi (unofficial; not verified this session).
- Avoid repeats with a "recently played" exclusion window, and cap autoplay so a human DJ can always jump in.

### Gaps
- No official ListenBrainz statement on rate limits for LB Radio endpoints was found.
- No Deezer documentation was fetched confirming the exact response shape of `/artist/{id}/radio` in 2026.

## Q7. Concrete recommended "search stack", fallback order and caching strategy

### Takeaway
**Stack:** room-server (Node or Bun) proxy, SQLite + FTS5 cache, Deezer as the neutral catalog and ISRC bridge, Spotify search/ISRC for Spotify listeners (owner's token), YouTube Music (ytmusicapi) / YouTube Data API for YouTube listeners, and MusicBrainz for ISRC→links and enrichment. SoundCloud is URL-paste only. Drop Odesli and Last.fm, because both stopped being free/keyless in 2026. Cache *mappings* (IDs + minimal metadata) permanently and re-validate on playback failure. Cache *raw API payloads* briefly, or not at all.

### Cited Findings
- Deezer: no-auth catalog reads, ISRC, previews, no CORS → proxy — [musicapi.com Deezer](https://musicapi.com/blog/deezer-api-developers-endpoints-auth-integration-patterns)
- Spotify search: ≤10 results in dev mode, ISRC retained, no batch tracks in dev mode — [Spotify Feb 2026 changelog](https://developer.spotify.com/documentation/web-api/references/changes/february-2026); [Mar 2026 changelog](https://developer.spotify.com/documentation/web-api/references/changes/march-2026); [harmony #291](https://github.com/kellnerd/harmony/issues/291)
- YouTube Data API: ~100 searches/day on the default quota — [Google quota page](https://developers.google.com/youtube/v3/determine_quota_cost)
- MusicBrainz: 1 req/s, meaningful User-Agent, free non-commercial — [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API); [Rate Limiting](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting)
- iTunes: ~20/min, previews/art for promotion only — [Apple docs](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/Searching.html)
- Last.fm: Pro needed for non-scrobble calls since 2026-12-01; data non-commercial only — [navidrome PR #579](https://github.com/navidrome/website/pull/579); [Last.fm API ToS](https://www.last.fm/api/tos)
- Odesli: keyless API retired (401) — [Packagist omnisong/odesli](https://root.packagist.org/packages/omnisong/odesli); [odesli.js v2.0.0](https://github.com/MattrAus/odesli.js/releases/tag/v2.0.0)
- IDHS caches negative ISRC lookups only briefly — [IDHS musicbrainz.ts](https://github.com/sjdonado/idonthavespotify)

### Inferences
**Search (what the DJ types into)**
1. Local FTS5 over room history/favorites (instant, offline).
2. **If the DJ has Spotify linked:** Spotify `/search?type=track&limit=10`.
3. **Otherwise, or in addition:** Deezer `/search?q=artist:"…" track:"…"`, proxied.
4. iTunes Search as a no-key, CORS-friendly backup for metadata and artwork only. No ISRC, and don't use its previews for playback.
5. YouTube search (YT Music via ytmusicapi on the server, then the Data API) only when the DJ explicitly wants a YouTube-only item (covers, live sets, mashups).
6. Paste-a-link for any platform. Parse the URL and get metadata via oEmbed or the platform API.

**Resolve (per listener platform, at queue time, so tracks are ready before they play)**
1. Cache hit (`platform_ids`).
2. ISRC: Spotify `q=isrc:…`; Deezer `/track/isrc:…`; YT Music ISRC search; MusicBrainz `/isrc/{isrc}?inc=url-rels`.
3. Fuzzy (spotDL-style thresholds, version penalties, duration decay).
4. YouTube Data API on a miss (quota-guarded, e.g. hard-cap 80 searches/day).
5. Human pick / "fix match" UI.
6. Universal fallback: play the DJ's source via YouTube or SoundCloud embed for everyone.

**Rate-limit guards**
- One server-side queue per service: MusicBrainz 1/s; Deezer ≤ 10/s; iTunes ≤ 20/min; YouTube Data API daily budget counter; Spotify backoff on 429 + `Retry-After` (not re-verified).
- Treat Deezer HTTP 200 + `error.code==4` as a rate limit.

**Caching policy (terms-aware)**
- Store **IDs, ISRC, normalized title/artist, duration and the confidence/method** indefinitely. These are your own derived mapping data. Re-validate a platform ID only when playback fails or after a long TTL (e.g. 90 days).
- Store artwork **URLs**, not image files. Hotlink from the platform CDN or Cover Art Archive.
- Negative results: short TTL (hours to a day), following IDHS's approach for unknown ISRCs.
- Don't store or rebroadcast preview MP3s (iTunes terms restrict previews to promotion; Deezer's terms not verified).
- MusicBrainz data can be cached freely (training knowledge: core data is CC0; not re-verified). Respect the 1 req/s limit, and consider a mirror only if usage grows: 100 GB without search, 350 GB with.
- Spotify and YouTube caching limits come from their developer terms, which are for the platform-policy researchers. To be safe, keep only IDs plus the minimal metadata needed to display the queue and history.

**Serverless later**
- The same resolver runs as an edge/serverless function; IDHS proves the pattern on Cloudflare Workers.
- ytmusicapi is Python, so YT Music resolution either stays on a small always-on host / the owner's laptop, or is replaced by the quota-limited Data API plus the cache.

### Gaps
- Exact Spotify and YouTube API caching/retention clauses were not re-verified here (assumed covered by the platform-policy researchers).
- No 2026 measurement of how often ISRC matching succeeds Spotify→YouTube Music; anecdotal only.
- The exact Deezer rate limit and terms remain third-party-reported.
