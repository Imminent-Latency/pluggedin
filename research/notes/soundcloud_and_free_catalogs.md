# SoundCloud integration options and free/legal alternative music catalogs (as of 2026-12-12)

Scope: playback sources for a free, open-source, Plug.dj-style "listen together" web app for 5-20 friends (DJ rotation, synced playback, chat, voting). Local-first at first, serverless later. Spotify is primary, YouTube fallback, SoundCloud third.

Method note (read first): in this research session, `developers.soundcloud.com`, `audius.co` and `en.wikipedia.org` could not be fetched directly (the hosts did not resolve in this sandbox). Facts from those sites came from search-engine summaries of those pages, and from SoundCloud's official GitHub repo (`github.com/soundcloud/api`: issues, README, Agents.md), which could be read in full. Where a claim rests only on a search summary or a third-party vendor blog, it is marked as such.

## 1. SoundCloud API: registration, auth, rate limits, search, streaming, Go+/previews

### Takeaway
As of Dec 2026, SoundCloud API app registration is open, but **only to paid Artist Pro subscribers** (about $99/year). Even then, SoundCloud's own repo says the official streaming endpoint `/tracks/{urn}/streams` "only returns 30sec snippets" (AAC HLS), so a custom player gets previews, not full tracks. For a zero-cost app the REST API is effectively off the table. The only free full-track path is the embedded Widget (section 2).

### Cited Findings
**Registration (current, Dec 2026)**
- Nov 30, 2026: a SoundCloud maintainer replied in the official repo: "The API registration is now available exclusively through Artist Pro subscriptions." The reply links to the Artist Pro checkout and to `https://soundcloud.com/you/apps/new`. The question asked whether a non-Artist Pro route exists, and the reply offered none. The issue was closed the same day. — [soundcloud/api issue #628](https://github.com/soundcloud/api/issues/628)
- Another GitHub issue (opened Nov 20, 2026) states: "SoundCloud currently requires an Artist Pro subscription to register API applications and obtain credentials." — [meetube issue #302](https://github.com/yashoncode/meetube/issues/302)
- Third-party timeline (single source, not verified against SoundCloud): self-service keys have been issued instantly since **18 May 2026**, only to Artist Pro subscribers, via soundcloud.com/you/apps or a CLI. An official CLI and OpenAPI spec appeared on GitHub on 16 June 2026. — [crawlfeed.dev](https://crawlfeed.dev/blog/soundcloud-api). Vendor blogs [musicapi.com](https://musicapi.com/blog/soundcloud-api-key) and [GreatAPIs (checked July 2026)](https://greatapis.com/api/soundcloud/) report the same Artist Pro prerequisite.
- The official repo README says keys come from soundcloud.com/you/apps or the `sc-api-auth.mjs` CLI (with a `--remote` pairing-code mode for headless sign-in). Unused apps' keys "may have been revoked". The Ruby, Python and JS SDKs are unmaintained ("we're not maintaining the Ruby, Python or JS SDK anymore"). The OpenAPI spec is at `openapi/api.yaml`. — [soundcloud/api README](https://github.com/soundcloud/api)
- SoundCloud's Agents.md says the company "currently" limits credentials to **one application per person**. — [soundcloud/api Agents.md](https://github.com/soundcloud/api/blob/master/Agents.md)
- **HISTORICAL / OUTDATED:** older guides say registration has been closed since 2017 with no reopening. This is superseded by the 2026 Artist Pro self-serve route. — [rapidevelopers Bolt.new guide](https://rapidevelopers.com/bolt-ai-integrations/soundcloud-api)

**Cost of the prerequisite**
- Artist Pro is listed at "$8.25 / month, billed yearly for $99". The cheaper "Artist" tier is $3.25/month or $39/year. — [SoundCloud pricing page](https://soundcloud.com/getstarted/pricing) (via search summary). The Artist tier launched Dec 2024. — [TechCrunch, 2024-12-17](https://techcrunch.com/2024/12/17/soundcloud-introduces-a-new-cheaper-paid-plan-for-artists)
- Monthly-billed Artist Pro was $15.99 when a third-party tracker checked checkout on 2026-10-26 (unverified). — [recurdash](https://recurdash.com/subscription-pricing/soundcloud)

**Auth (OAuth 2.1)**
- OAuth 2.1 is required for all authenticated requests. Use the Authorization Code flow with PKCE and verify `state`. The legacy token endpoint `api.soundcloud.com/oauth2/token` is "deprecated". Client Credentials is listed as a supported auth mode. — [soundcloud/api Agents.md](https://github.com/soundcloud/api/blob/master/Agents.md)
- The token endpoint is `https://secure.soundcloud.com/oauth/token`. Requests use the header `Authorization: OAuth <access_token>` (not `Bearer`). Client-credentials tokens can't call `/me` endpoints (they return 401). Refresh tokens are reportedly single-use. These details come from a third-party TS client and guides. — [soundcloud-api-ts docs](https://twin-paws.github.io/soundcloud-api-ts/); [crawlfeed.dev](https://crawlfeed.dev/blog/soundcloud-api)
- "All API clients are treated as confidential and require a Client Secret for token exchange." This is a GitHub issue author's summary of the terms. — [meetube issue #302](https://github.com/yashoncode/meetube/issues/302)

**Rate limits**
- 15,000 play/stream requests per 24h per `client_id`. Exceeding it returns HTTP 429, and `X-Ratelimit-*` headers show the quotas. Some approved production apps get up to 10x. Client Credentials token issuance is capped at **50 tokens per 12h per app** and **30 per hour per IP**. SoundCloud says to cache tokens and refresh them. — [SoundCloud Rate Limits page](https://developers.soundcloud.com/docs/api/rate-limits) and [LLM-context page](https://developers.soundcloud.com/docs/llm-context) (via search summary)
- HISTORICAL: the 15,000/day play limit was introduced July 1, 2015. The announcement said it had "no impact on the SoundCloud embedded player." — [SoundCloud blog: Introducing Rate Limits](https://developers.soundcloud.com/blog/introducing_rate_limits) (via search summary). A 2015 press headline framed it as limiting "embedded tracks", which conflicts with that blog. — [The Next Web](https://thenextweb.com/news/soundcloud-now-limits-embedded-tracks-to-15000-plays-per-day)

**Search / IDs**
- Path parameters now use URNs (e.g. `soundcloud:tracks:308946187`). Numeric IDs are deprecated. Cursor pagination uses `next_href` or `linked_partitioning=true`. `/tracks/{urn}/related` accepts an `access` filter. — [Agents.md](https://github.com/soundcloud/api/blob/master/Agents.md)
- SoundCloud offers no public search without credentials. — [Parachord issue #1217](https://github.com/Parachord/parachord/issues/1217) (via search summary)

**Streaming endpoint and formats**
- Official repo guidance: do not use the legacy `/stream` endpoint. Use `/tracks/{track_urn}/streams`, which "only returns 30sec snippets", in AAC HLS (e.g. `hls_aac_160_url`). — [Agents.md](https://github.com/soundcloud/api/blob/master/Agents.md)
- Format migration timeline (issue #441):
  - Sep 12, 2025: MP3 and Opus transcodings were announced for removal (first Nov 15, 2025, then extended to Dec 31, 2025).
  - Aug 5, 2026: most of the catalog had been retranscoded to AAC.
  - Week before Aug 17, 2026: **progressive MP3 (`http_mp3_128_url`) was removed** (release 2026-08-12). HLS MP3 stays until migration finishes. HLS Opus is slated for removal.
  - Sep 29, 2026: staff said "AAC is the only streaming format going forward."
  - `preview_mp3_128_url` still exists.
  - Staff said api-v2 "is not intended for public use".
  — [soundcloud/api issue #441](https://github.com/soundcloud/api/issues/441); [SoundCloud blog: AAC HLS](https://developers.soundcloud.com/blog/api-streaming-urls)
- A January 2026 report (via search summary): staff called `/stream` end-of-life, said `/streams` is the only official streaming endpoint, and said returned URLs now require authentication. A developer also reported HLS playback problems in Firefox. — [search summary referencing soundcloud/api issues](https://github.com/soundcloud/api/issues)
- For most tracks the API now returns only `aac_160k`, `aac_96k` and `abr_sq`, all over HLS. — [Music Assistant PR #6975](https://github.com/music-assistant/server/pull/6975)
- Real-world test (Parachord, Nov 2, 2026, signed-in account): `/tracks/{id}/stream` with the token in the URL returned 429 for every track. With the token as a header, it redirected to a ~30 s preview, even for tracks marked `playable`. `/streams` offered full tracks only as AAC HLS. Download and preview links returned 403: "An active Artist Pro subscription is required." — [Parachord PR #1209](https://github.com/Parachord/parachord/pull/1209). (Partial conflict: Parachord saw full-length AAC HLS in `/streams`, while SoundCloud's Agents.md says `/streams` returns 30 s snippets. Agents.md is the official statement.)
- On mobile, "SoundCloud's API no longer gives signed-in users full tracks". Preview URLs returned 403/429 on Android. — [Parachord-mobile PR #496](https://github.com/Parachord/parachord-mobile/pull/496)

**Go+ / premium / access field**
- "SoundCloud Go-only content requires robust authentication and a separate written agreement with SoundCloud." This is a GitHub author's summary of the terms. — [meetube issue #302](https://github.com/yashoncode/meetube/issues/302)
- The `access` field (playable / preview / blocked) did not reliably predict playability: a `blocked` track played in full in the widget, and three `preview` tracks didn't play. — [Parachord PR #1209](https://github.com/Parachord/parachord/pull/1209)

### Inferences
- Zero-cost verdict: the official REST API now costs at least $99/year (Artist Pro) and is limited to one app per person. Its documented stream output is 30-second AAC HLS snippets. This fails the "free" requirement and gives a poor custom-player experience. Don't build on the REST API. Use the Widget, plus paste-a-URL and oEmbed for metadata.
- If someone in the group already pays for Artist Pro, a key could add search (`/tracks?q=`-style queries; endpoint not verified this session). Search results would still be played through the Widget, not `/streams`. Keep the client secret server-side (confidential client), and cache client-credentials tokens because of the 50/12h cap.
- HLS AAC in a custom player would need hls.js on Chrome/Firefox and auth-bearing URLs, and reportedly has Firefox issues. That is more complexity for preview-only output.

### Gaps
- Couldn't read developers.soundcloud.com directly to confirm the exact search endpoint parameters, the current `access` semantics, or the full auth guide text.
- No official SoundCloud blog post found that announces the May 2026 Artist Pro-only reopening. The date comes from one third-party timeline.
- Whether `/streams` returns full-length streams for some partner or approved apps (Parachord's observation) versus 30 s for everyone (Agents.md) is unresolved.

## 2. SoundCloud Widget API (embedded player) and keyless use via oEmbed

### Takeaway
The HTML5 Widget (`w.soundcloud.com/player/?url=...`) plus its JS API (`seekTo`, `getPosition`, events) needs **no API key and no sign-in** for playback. This is the only zero-cost, full-track SoundCloud path, and it is good enough for roughly synced playback. Limits: no keyless search (users paste URLs), Go+ tracks may play as 30 s previews that fire FINISH early, and autoplay or mobile behavior needs care. No source documented ads in the widget or a visibility requirement.

### Cited Findings
- Official Widget API docs list `seekTo(milliseconds)`, `getPosition(callback)` and an `auto_play` URL parameter. The docs page is old (dated ~1,400 days back in search metadata). — [SoundCloud Widget API docs](https://developers.soundcloud.com/docs/api/html5-widget) (via search summary)
- SoundCloud engineering: during an in-progress seek, `getPosition()` returns the *requested* position rather than the live playhead. — [SoundCloud blog: Playback on Web at SoundCloud](https://developers.soundcloud.com/blog/playback-on-web-at-soundcloud) (via search summary)
- Parachord (Nov 2, 2026) moved all SoundCloud playback to the widget:
  - The widget runs in a **hidden iframe** on `w.soundcloud.com/player`. The app speaks the postMessage protocol directly without `api.js`, and accepts only messages from `https://w.soundcloud.com`.
  - "Playback no longer requires a SoundCloud sign-in. Search and resolution still do."
  - Tested: seek to 2:00, pause/resume, volume (`getVolume`), position reads, and track-end advance.
  - Some tracks load but never start. They treat a track as unplayable if it doesn't start within 10 s.
  — [Parachord PR #1209](https://github.com/Parachord/parachord/pull/1209)
- Go+ preview behavior in the widget: a preview "starts, fades out at 0:30, and fires the `finish` event, while `getDuration` still reports the full length". The fix: call `getCurrentSound` once playback moves and reject snippets. — [Parachord-mobile PR #496](https://github.com/Parachord/parachord-mobile/pull/496)
- Mobile (Nov 3, 2026):
  - The widget works in a hidden Android WebView or iOS WKWebView.
  - On iOS, WebKit owns the lock screen. They needed Media Session metadata and handlers, and a silent looping audio element to keep the audio session alive between tracks while locked (otherwise the next track played silently).
  — [Parachord-mobile PR #496](https://github.com/Parachord/parachord-mobile/pull/496)
- Autoplay: no SoundCloud-specific guidance found. One project notes that autoplay works when triggered by a user button press, and that Electron needs `autoplayPolicy: 'no-user-gesture-required'`. — [nts-station issue #14](https://github.com/Yontemoon/nts-station/issues/14) (via search summary)
- oEmbed: `GET soundcloud.com/oembed?url=...` works without credentials. It returns `title`, `author_name`, `thumbnail_url` and embed `html`, but not duration, `streamable` or `access`. — [Parachord issue #1217](https://github.com/Parachord/parachord/issues/1217) (via search summary). Guides also describe the Widget API and oEmbed as needing "no credentials at all". — [Webflow integration page](https://webflow.com/integrations/soundcloud) (promotional)
- A React wrapper with TypeScript types for the Widget API exists. — [twin-paws/soundcloud-widget-react](https://github.com/twin-paws/soundcloud-widget-react)

### Inferences
- Background, not re-verified this session because the docs host was unreachable: the long-stable Widget API also exposes:
  - `SC.Widget(iframe)` and `widget.load(url, {auto_play,...})`
  - `play`, `pause`, `toggle`, `getDuration`, `setVolume`, `getCurrentSound`
  - events `READY`, `PLAY`, `PAUSE`, `FINISH`, `PLAY_PROGRESS`, `SEEK`, `ERROR`

  Parachord's use of `getCurrentSound`, `getVolume` and `finish` is consistent with this.
- Sync recipe: the server or host broadcasts `{trackUrl, startedAt}`. Each client calls `load` then `seekTo(now - startedAt)` once `READY`/`PLAY` fires. It polls `getPosition` (or listens to `PLAY_PROGRESS`) and re-seeks if drift exceeds ~1-2 s. Ignore position reads taken mid-seek, which return the target value. Expect looser sync than an `<audio>` element.
- Require a "Join room / Start audio" click on each device to satisfy browser autoplay rules, especially iOS Safari.
- Treat any track whose FINISH fires near 30 s while `getDuration` is longer, or whose `getCurrentSound` shows a snippet, as "preview only, skip". Treat no start within ~10 s as unplayable.
- A hidden iframe works technically (Parachord), but whether SoundCloud's terms require the player to stay visible or branded is unverified. The safest option is to show the widget (it also provides attribution).
- No search without a key: the UI should accept pasted SoundCloud URLs and use oEmbed for title and artwork. Duration is known only after the widget loads (`getDuration`).

### Gaps
- No source found on whether the embedded widget shows audio or visual ads, or how ads would affect `seekTo`/`getPosition` timing.
- No official statement found on a minimum widget size or visibility requirement, or on whether hidden-iframe playback is allowed.
- Couldn't confirm the current full method and event list from the live docs page.

## 3. SoundCloud API Terms of Use: synced playback, attribution, downloading, caching

### Takeaway
The API terms ban downloading, offline access and persistent caching (session caching only), and require attribution: credit the uploader, show the SoundCloud logo, and link to the track. A reported clause also restricts aggregating content into an alternative on-demand service and **"a playback experience that combines SoundCloud content with content from other services"** unless licensed. That clause is directly relevant to a multi-source room. No clause was found that mentions synchronized or group listening specifically.

### Cited Findings
- No caching or downloading: apps can't include file-save features or be designed to cache, download or persistently store User Content. Session-based caching is allowed only as reasonably necessary, and the content must become unavailable when the session ends. No offline access, even when the uploader allows downloads. Apps must reflect uploader changes (removals, disabled API access) as soon as reasonably possible. — [SoundCloud API Terms of Use](https://developers.soundcloud.com/docs/api/terms-of-use) (via search summary; full text not fetched)
- Attribution: credit the Uploader. The developer guide says custom players should credit the uploader, credit SoundCloud with one of its logos, and link to the work's SoundCloud page. — [API Terms](https://developers.soundcloud.com/docs/api/terms-of-use); [API Guide](https://developers.soundcloud.com/docs/api/guide) (via search summary)
- Aggregation and mixing (GitHub author's summary of the terms): they "prohibit creating an alternative on-demand service that aggregates SoundCloud user content from multiple users" and restrict "a playback experience that combines SoundCloud content with content from other services" "unless the relevant use is explicitly licensed". — [meetube issue #302](https://github.com/yashoncode/meetube/issues/302)
- Other reported clauses:
  - No using User Content to train AI (secondhand).
  - Delete personal data within 7 days of revocation (secondhand).
  - "Delete the user's SoundCloud data when they disconnect."
  - Respect `Retry-After` and back off.
  — [API Terms search summary](https://developers.soundcloud.com/docs/api/terms-of-use); [meetube issue #302](https://github.com/yashoncode/meetube/issues/302)
- Circumventing credentials: "any attempt to circumvent this and obtain a new client ID and Security Code is strictly prohibited". This is quoted secondhand by a third-party library. — [soundcloud-api-ts docs](https://twin-paws.github.io/soundcloud-api-ts/)
- SoundCloud also has a help-center "API usage policies" article. — [help.soundcloud.com](https://help.soundcloud.com/hc/en-us/articles/115003446727-API-usage-policies) (content not read)

### Inferences
- If the app uses the API (key, search, `/streams`), interleaving SoundCloud tracks in one queue with Spotify and YouTube plausibly falls under the "combines SoundCloud content with content from other services" restriction. Using only the public embed widget (no API key) arguably sits under SoundCloud's general embedding feature, not the API terms. That reading is unverified and is a question for the legal researcher.
- Practical compliance for the widget path: show the widget or a visible credit with uploader name and a link to the track page, never download or cache audio, and drop tracks whose embed fails (respects uploader removal).
- Synced playback itself (each listener streams from SoundCloud in their own browser) involves no re-streaming or caching. That is lower risk than relaying audio.

### Gaps
- Couldn't fetch the live Terms of Use page. The exact current wording, its last-updated date, and the verbatim aggregation and mixing clause weren't verified first-hand.
- No clause found that explicitly addresses group, synchronized or "listen-together" playback, or a public-performance angle.

## 4. SoundCloud DJ integrations (Go+ in Serato, rekordbox, VirtualDJ, djay)

### Takeaway
SoundCloud streams inside major DJ apps for paying Go+/DJ subscribers ($10.99-$19.99/month). These are closed partner integrations for end users, not something a hobby web app can call. They're irrelevant to this project except as context.

### Cited Findings
- In 2026, Serato DJ Pro/Lite, rekordbox, VirtualDJ and djay support SoundCloud (Go+) streaming. Serato allows one streaming service at a time. — [Digital DJ Tips](https://www.digitaldjtips.com/best-music-streaming-services/); [The DJ Revolution](https://www.thedjrevolution.com/best-dj-software/)
- Go+ is $10.99/month. A newer DJ plan at $19.99/month adds offline playback, which works in rekordbox and VirtualDJ (prices vary by region). — [Club DJ Software](https://www.clubdjsoftware.com/blog/can-you-dj-with-soundcloud)
- Streamed tracks generally can't be recorded internally. Serato DJ Pro blocks it, and rekordbox and djay restrict it by source. — [RecordCase](https://www.recordcase.de/en/dj-software-comparison-2025-rekordbox-serato-traktor-virtualdj-explained)
- "Go-only content requires robust authentication and a separate written agreement with SoundCloud." — [meetube issue #302](https://github.com/yashoncode/meetube/issues/302)

### Inferences
- These integrations rest on bilateral partner deals and paid user subscriptions. No public SDK route exists for a hobby web app. Skip them.

### Gaps
- No public documentation found on how DJ-software partners get Go+ streaming access (presumably private agreements).

## 5. Free and legal alternative sources with APIs

### Takeaway
Best fits for zero-cost, full-track, syncable playback, all of which work with a plain `<audio>` element and `currentTime`, which syncs better than iframes:
1. **Audius**: free API tier, 10 req/s and 500k req/month, MP3 stream endpoint with Range support.
2. **Jamendo**: free for non-commercial use, 35k req/month, full-track MP3, CC-licensed, attribution and backlink required.
3. **Internet Archive / Live Music Archive**: keyless Advanced Search and Metadata APIs, full files, respect stream-only items.

Weaker options:
- **Mixcloud**: widget only. Good for DJ mixes, but there is no audio API.
- **ccMixter**: open query API, but scripted media requests got 403s in Nov 2026.
- **Bandcamp**: embeds only, no public catalog API.
- **Deezer**: new app registration closed, 30 s previews only.
- **Free Music Archive**: API shut down.

### Cited Findings
**Audius (decentralized; status Dec 2026: active)**
- The official API Plans page lists a **Free** plan ("always free", 10 requests/second, 500,000 requests/month) and an **Unlimited** plan (contact for pricing). "Create API Key" issues an API key and a bearer token. — [Audius API Plans](https://api.audius.co/plans); [Audius JS SDK docs](https://docs.audius.co/sdk/) (via search summary)
- Base URL `https://api.audius.co/v1`. The key goes in an `x-api-key` header, and an optional `Authorization: Bearer` header is shown. The key alone suffices for read-only, browser-side use. Writes use OAuth or a secret. — [audius.co/skill.md](https://audius.co/skill.md) and [Audius REST guide](https://docs.audius.org/developers/guides/rest-api) (via search summary)
- `GET /v1/tracks/{track_id}/stream` returns a streamable MP3 and honors the `Range` header. `app_name` is a query parameter on v1 endpoints ("not required but strongly encouraged"). — [Audius docs: stream track](https://docs.audius.org/developers/api/stream-track); [REST guide](https://docs.audius.org/developers/guides/rest-api) (via search summary)
- Track metadata includes an `is_streamable` boolean (third-party summary). — [Audius API on Grokipedia](https://grokipedia.com/page/Audius_API) (low-quality source)
- Conflict: a vendor blog says reads need no API key. Official docs say to get a key. Follow the official docs. — [musicapi.com blog](https://musicapi.com/blog/audius-api-integration-web3-music-infrastructure)
- The open-source API backend is on GitHub. The npm SDK is `@audius/sdk`. — [AudiusProject/api](https://github.com/AudiusProject/api); [npm @audius/sdk](https://www.npmjs.com/package/@audius/sdk)

**Jamendo**
- The API is free for non-commercial use. Commercial use includes "any revenue arising from affiliation programs or advertising" and needs a quote. The quota is **35,000 API requests/month**. — [Jamendo Licensing help: Jamendo API](https://help-licensing.jamendo.com/hc/en-us/articles/20699346005661-Jamendo-API)
- Register at devportal.jamendo.com for a client_id (one ID per application; duplicates may be deleted). Rate limits are counted per application or per requesting IP. Full streams come from the track's `audio` field in `mp32` format, and the separate download field can stay unused. Terms: `https://devportal.jamendo.com/api_terms_of_use`. — [mammamiradio music-sources.md](https://github.com/florianhorner/mammamiradio/blob/main/docs/music-sources.md)
- Reported terms: credit the artist and Jamendo, backlink to each track page, and no app designed around caching or offline access (secondary source). — [search summary of GitHub issue](https://github.com/slackysoba/sobafm/issues/116); [Openverse Jamendo issue](https://github.com/WordPress/openverse/issues/1763)
- Page size max 200 per request (`limit`). — [Jamendo API docs: reviews/tracks](https://developer.jamendo.com/v3.0/reviews/tracks)
- Tracks carry varied CC licenses (e.g. CC BY 3.0). Filtering by license is feasible. — [mammamiradio music-sources.md](https://github.com/florianhorner/mammamiradio/blob/main/docs/music-sources.md)

**Free Music Archive (FMA)**
- FMA shut its API down "due to the heavy load this put on our servers". — [FMA App developers page](https://freemusicarchive.org/app-developers). ProgrammableWeb marks the FMA REST API deactivated. — [ProgrammableWeb](https://www.programmableweb.com/api/free-music-archive-rest-api)
- Nov 2026: a project found "the API is closed and scraping isn't allowed". An anonymous request redirected to login. — [sobafm issue #111](https://github.com/slackysoba/sobafm/issues/111)

**Internet Archive (incl. Live Music Archive, collection `etree`)**
- The keyless Advanced Search API is `archive.org/advancedsearch.php?q=...&fl[]=...&rows=&page=&output=json` (e.g. `mediatype:audio`). `metadata/<identifier>` lists the files for an item or show. — [tunelle issue #533](https://github.com/Koeroesi86/tunelle/issues/533); [cdybdahl/lms-archive-org](https://github.com/cdybdahl/lms-archive-org) (third-party, via search summary)
- Some LMA items are **stream-only**. In metadata-based tools the per-file download URL is null for those. No search filter for stream-only was found. — [search summary of lms-archive-org](https://github.com/cdybdahl/lms-archive-org)
- Open questions in one integration proposal: whether advancedsearch needs credentials, and whether `Range` is honored on the redirected file host. — [tunelle issue #533](https://github.com/Koeroesi86/tunelle/issues/533)

**ccMixter**
- The query API (`https://ccmixter.org/api/query?tags=...&sort=...&limit=...&dataview=info`) needs no key and is described on ccMixter's about page as "open to third-party applications". But `robots.txt` reportedly disallows `/api/`. — [sobafm issue #111](https://github.com/slackysoba/sobafm/issues/111)
- Licenses are mixed: of 205 candidates, 177 were CC BY-NC 3.0, 23 CC BY 3.0 and 5 BY-NC 4.0.
- Nov 5, 2026: scripted and `curl` media requests got **HTTP 403**, while a browser got the full file. The cause was not established.
- No published rate limit. The project self-limited to 1 request/second.
- — all three points above: [sobafm issue #111](https://github.com/slackysoba/sobafm/issues/111)

**Bandcamp**
- Embeds are an iframe to `bandcamp.com/EmbeddedPlayer/...` with a numeric album or track ID. The ID is often scraped from page HTML, which is not a documented interface. oEmbed and embeds need no auth. The oEmbed URL is uncertain (`bandcamp.com/api/oembed` vs `bandcamp.com/oembed`). — [openpublicapis Bandcamp](https://openpublicapis.com/api/bandcamp); [@jgarber/bandcamp-player](https://www.npmjs.com/package/@jgarber/bandcamp-player) (via search summary)
- There is no public catalog API. A limited official API (bandcamp.com/developer) is reportedly restricted to artists and labels selling on Bandcamp, with no public search or discovery. One project says Bandcamp forbids scraping. — [search summary citing Parse listing and GitHub projects](https://openpublicapis.com/api/bandcamp)

**Mixcloud**
- Official docs: "Audio streams are not available through the Mixcloud API", because of usage reporting and royalties, and because "hosting, streaming and licensing the audio costs us money". Embed the widget instead. The API can generate embed HTML (`/embed-html/` on a show key). A separate Widget JavaScript API handles play, pause, seek and events. — [Mixcloud Developers](https://www.mixcloud.com/developers/) (via search summary)
- The widget host is `player-widget.mixcloud.com`. Browser autoplay rules apply: a play without a user gesture can be refused. — [Video.js mixcloud-audio docs](https://videojs.org/docs/framework/html/reference/components/mixcloud-audio)
- Exclusive shows are flagged `is_exclusive`, and seeking may be refused on some shows for licensing reasons (developer notes, later contradicted in the same thread; unverified). — [simple-feed-reader issue #1932](https://github.com/larspohlmann/simple-feed-reader/issues/1932)

**Deezer**
- New developer app creation is closed ("We're not accepting new application creation at this time"). A Deezer community thread describes it as suspended indefinitely due to ToS violations and abuse. — [multi-scrobbler issue #175](https://github.com/FoxxMD/multi-scrobbler/issues/175); [Deezer Community thread](https://en.deezercommunity.com/other-devices-49/impossible-de-creer-une-app-migration-spotify-vers-deezer-pour-un-projet-de-decouvert-et-jeux-musicaux-82752)
- One project's notes say Deezer stopped new registrations for individuals in 2025, still closed as of March 2026, and that third-party SDK playback was 30 s previews only. — [true-library issue #34](https://github.com/BobMoonbird/true-library/issues/34) (via search summary)

### Inferences
- **Audius** is the strongest extra source. Free key, search, and MP3 with Range give precise sync via `<audio>.currentTime`, and it suits serverless use (browser calls the API directly). Filter for `is_streamable` and skip gated tracks. Send `app_name`.
- **Jamendo** fits a non-commercial friends app well. The 35k requests/month is ample for 5-20 people. Show the artist, the license and a backlink, and never cache. Prefer filtering to CC BY / BY-SA if you want to minimize license ambiguity, though BY-NC is fine for non-commercial streaming.
- **Internet Archive / LMA**: keyless with full files. Good for live concerts and public domain. Pick MP3 derivatives for bandwidth. For stream-only items, stream from archive.org in the browser and never offer a download.
- **ccMixter**: stream media directly in each listener's browser (which worked) rather than proxying it. The 403s on scripted fetches make server-side use fragile.
- **Mixcloud**: a nice "DJ set" source, because mixes are licensed through Mixcloud's platform. Sync via its widget is similar to SoundCloud's. Mixes are long, so seek precision matters.
- **Bandcamp**: embed-only and no documented JS control API found. Treat it as "share a link or embed in chat", not a queue source.
- **Deezer**: not viable as a new integration (no new apps, preview-only). At most link-outs.
- **FMA**: skip. No API, scraping disallowed.

### Gaps
- Couldn't fetch docs.audius.org or audius.co directly. Not confirmed: whether the stream endpoint strictly requires the API key, the current Audius API terms text, and gated-content field names (stream-gated / purchase-gated).
- Couldn't retrieve Jamendo's live API terms page to confirm the 2026 attribution, backlink and caching wording, or whether `audio` stream URLs count against the request quota.
- No official archive.org API doc retrieved this session. Rate limits or etiquette for advancedsearch are unconfirmed. Unverified background: the Grateful Dead soundboard recordings were made stream-only on LMA in 2005, and LMA accepts only "taper-friendly" artists that allow non-commercial trading. Wikipedia couldn't be fetched to confirm either.
- Bandcamp: no confirmation of the oEmbed URL or of any embed JS API (play, seek, events).
- Mixcloud: no official statement on ads in the widget, or on licensing terms for third-party autoplay embeds. Status of the Mixcloud API's OAuth registration not checked.
- Deezer: whether the historically keyless public endpoints (`api.deezer.com/search` returning 30 s `preview` MP3s) still work without an app wasn't verified this session.

## 6. Local files (friends' own MP3/FLAC) via WebRTC or upload

### Takeaway
Technically easy and zero-cost. Either play the file in the DJ's browser and send it to peers as a live WebRTC audio track (`captureStream()` from an `<audio>` element), or upload the file to the LAN host and serve it over HTTP so every client plays it with `<audio>` (best sync). Legally, streaming copyrighted personal files to friends is a public-performance or communication question, not a ToS one. The legal researcher covers this.

### Cited Findings
- Pattern: get the MediaStream from an `<audio>` element via `captureStream()`, then publish its audio track to peers. — [Twilio blog: play audio files in a video call](https://www.twilio.com/en-us/blog/play-audio-files-twilio-video-call)
- Chrome documents `captureStream()` on media elements so a stream "played from a file" can be "live-streamed via WebRTC". — [Chrome Developers: capture-stream](https://developer.chrome.com/blog/capture-stream.md.txt)
- Existing demos: RTCMultiConnection streams WebM or MP3 files over WebRTC to peers. `enobufs/webrtc-audio-streaming` reads an MP3 and streams it to a receiver in real time. — [WebRTC Experiment: pre-recorded media](https://webrtc-experiment.com/Pre-recorded-Media-Streaming); [enobufs/webrtc-audio-streaming](https://github.com/enobufs/webrtc-audio-streaming); overview at [webrtcHacks](https://webrtchacks.com/all-the-ways-to-send-a-video-file-over-webrtc/)
- Older reports (2017) say file-based streams sometimes failed to play remotely in some browser combinations. — [webrtcHacks / discuss-webrtc threads](https://groups.google.com/g/discuss-webrtc/c/8WPkrMXUA_Y)
- A comparable open-source radio project plays operator-supplied local files (MP3, M4A, AAC, FLAC, OGG, Opus, WAV), makes "no rights claim", and credits them as "Provided by the station operator". — [mammamiradio music-sources.md](https://github.com/florianhorner/mammamiradio/blob/main/docs/music-sources.md)

### Inferences
- WebRTC live relay: everyone hears the DJ's playback in sync by construction (the mesh is fine at 5-20 people, or one SFU). Costs: the DJ's upload bandwidth, WebRTC's Opus compression, and the DJ's tab must stay open.
- Upload and serve (LAN host or, later, object storage): best quality and sync via shared timestamps. But it creates server-side copies, which raises the copyright stakes and storage cost when hosted. Delete after play, à la mammamiradio's "no persistence".
- FLAC: Safari's `<audio>` support varies. Transcoding or preferring MP3/AAC is simpler (not verified this session).

### Gaps
- No source consulted this session on the legal status of streaming personal copies to friends (out of scope; the legal researcher covers it).
- Cross-browser `captureStream()` support (especially Safari) not verified this session.

## 7. Unofficial SoundCloud stream extraction (yt-dlp, scdl, client_id scraping)

### Takeaway
Tools like yt-dlp scrape SoundCloud's public web-app `client_id` from its JS and call the internal `api-v2` endpoints to get full streams. This **violates SoundCloud's terms**: api-v2 is "not intended for public use" per SoundCloud staff, credential circumvention is reportedly "strictly prohibited", and downloading or ripping is banned. It is also brittle (rotating IDs, DataDome bot detection). The safe path is the official embedded Widget plus oEmbed, with no key, no download and visible attribution.

### Cited Findings
- yt-dlp's SoundCloud extractor fetches the homepage, regex-extracts a 32-character `client_id` from page scripts, caches it, falls back to a hardcoded ID, and targets the `api-v2` base URL. — [yt-dlp soundcloud.py](https://github.com/yt-dlp/yt-dlp/blob/master/yt_dlp/extractor/soundcloud.py) (via search summary)
- SoundCloud staff: api-v2 "is not intended for public use" and developers should avoid it. — [soundcloud/api issue #441](https://github.com/soundcloud/api/issues/441)
- Reported terms wording: "any attempt to circumvent this and obtain a new client ID and Security Code is strictly prohibited" (quoted secondhand by a library vendor). — [soundcloud-api-ts docs](https://twin-paws.github.io/soundcloud-api-ts/)
- Scraping guides report that SoundCloud rotates the embedded `client_id` "every few days" and is a DataDome customer (active bot detection). These are vendor-style sources. — [roundproxies](https://roundproxies.com/blog/scrape-soundcloud/); [scraperly](https://scraperly.com/scrape/soundcloud-api)
- An open-source project's stance: "Technical access is not permission". Its yt-dlp extraction is opt-in only and never marked "cleared". — [mammamiradio music-sources.md](https://github.com/florianhorner/mammamiradio/blob/main/docs/music-sources.md)
- The API terms ban download, offline and persistent caching features (see section 3). — [SoundCloud API Terms](https://developers.soundcloud.com/docs/api/terms-of-use)

### Inferences
- **ToS-violating, do not ship:** client_id scraping, api-v2 calls, and yt-dlp or scdl-based stream or download relays. Beyond ToS, server-side relaying of ripped audio to a group is the riskiest copyright posture, and it would break whenever SoundCloud rotates IDs or tightens bot defenses.
- **Recommended safe path:** each listener's browser loads the official widget for the pasted track URL. Use oEmbed (keyless) for title and artwork, Widget API `seekTo` and `getPosition` for sync, and visible credit with a link back. Skip previews and blocked tracks automatically. Optionally, if a member already has Artist Pro, use the official API only for search.

### Gaps
- No primary SoundCloud text was retrieved this session that names yt-dlp or scdl specifically, and none on enforcement against hobby projects.
- scdl's current mechanism (it historically also used scraped client IDs) wasn't checked this session.
