# YouTube as the fallback playback source for a synced "listen together" room (state as of 2026-12-12)

> Method note for the report writer: this session could not reach developers.google.com or web.archive.org directly (DNS blocked by the sandbox). Facts marked "(via search extract)" come from search-engine extracts of the official Google pages, not from reading the whole page. They agree with each other and with older knowledge, but before shipping, check the live pages: IFrame API reference, Developer Policies, Quota Calculator, Data API revision history. Everything else was read from GitHub, vendor or community pages, or tech-press search results, and the source's quality is noted where it matters.

## 1. YouTube IFrame Player API: loading, seeking, timing, events, autoplay, mobile/iOS, blocked videos, player size, hidden/audio-only

### Takeaway
The official IFrame embed is the only zero-cost, terms-compliant way to play YouTube in the room. It gives you video-ID loading, `seekTo`, `getCurrentTime` and state events, which is enough for "server timestamp + client seek" sync. But the player must be visible and at least 200x200 px. Audio-only, hidden or background playback is explicitly banned. Embed-disabled (101/150), age-restricted and region-blocked videos fail, and a new error 153 (July 2025) breaks embeds that send no HTTP Referer. That matters for a local-first app served from `file://`, Electron or WebViews.

### Cited Findings
- **Player states** exposed through `onStateChange`: -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 video cued. No separate "ad playing" state is documented. — [Elfsight IFrame API guide](https://elfsight.com/guides/youtube-iframe-api/); [Google IFrame API reference](https://developers.google.com/youtube/iframe_api_reference) (via search extract)
- **Common sync approach**: poll `player.getCurrentTime()` on an interval while state is PLAYING. — [Elfsight IFrame API guide](https://elfsight.com/guides/youtube-iframe-api/)
- **Minimum size**: "Embedded players must have a viewport that is at least 200px by 200px. If the player displays controls, it must be large enough to fully display the controls without shrinking the viewport below the minimum size." — [Google IFrame API reference / player docs](https://developers.google.com/youtube/iframe_api_reference) (via search extract)
- **Hidden/background player banned**: the Developer Policies prohibit features that play content, "including audio or video components, from a background player," meaning a player not shown in the page, tab or screen the user is viewing. Google's compliance guide gives "videos playing even when your API service window is closed or minimized" as an example of a violation. — [YouTube API Services Developer Policies](https://developers.google.com/youtube/terms/developer-policies); [Complying with YouTube's Developer Policies](https://developers.google.com/youtube/terms/developer-policies-guide) (via search extract)
- **Audio-only banned**: API clients must not separate or modify the audio or video parts of YouTube content (for example, no alternate audio tracks). The guide lists "offering downloads or separated audio tracks" (for example, mp3s of a video's audio) as prohibited. — [Developer Policies](https://developers.google.com/youtube/terms/developer-policies); [Developer Policies guide](https://developers.google.com/youtube/terms/developer-policies-guide) (via search extract)
- **Overlays**: overlays "for the purposes of obtaining user consent or playback controls (e.g. mute, full screen, play, pause, etc.) are acceptable so long as they do not conflict with the YouTube player UI elements." — [Developer Policies guide](https://developers.google.com/youtube/terms/developer-policies-guide) (via search extract)
- **Developer Policies are current**: the page was updated roughly 36 days before this search, so about early November 2026. — [Developer Policies](https://developers.google.com/youtube/terms/developer-policies) (via search extract; exact date not seen)
- **Error 101 / 150**: the owner has disabled embedded playback. 150 is the same as 101. Recommended handling is to treat it as permanent, skip to the next queue item and/or link out to YouTube. — [youtube_player_flutter issue #119](https://github.com/sarbagyastha/youtube_player_flutter/issues/119); [Elfsight guide](https://elfsight.com/guides/youtube-iframe-api/)
- **Error 153 (new, added 2025-07-09)**: "The request does not include the HTTP Referer header or equivalent API Client identification." — [IFrame API revision history](https://developers.google.com/youtube/iframe_api_revision_history); [IFrame API reference](https://developers.google.com/youtube/iframe_api_reference) (via search extract)
  - The usual cause is a `Referrer-Policy: no-referrer` on the page or iframe. The fix is `referrerpolicy="strict-origin-when-cross-origin"` on the iframe. — [University of Michigan KB](https://teamdynamix.umich.edu/TDClient/30/Portal/KB/Article/14491/Fixing-YouTube-Player-Error-153-with-Referrer-Policy-Settings)
  - In React Native WebView, adding a `Referer` header of `https://<app id>` fixed it. — [react-native-webview discussion #3855](https://github.com/react-native-webview/react-native-webview/discussions/3855)
  - Chrome extension pages hit 153 because Chrome sends no Referer from them. The workaround is a declarativeNetRequest rule that sets the header. — [Chromium extensions group](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/OUJad0q-d_g)
  - A blog reports that a missing or restrictive referrer policy also causes some error-150 cases in modern browsers. This is a lower-quality source. — [codegenes.net](https://www.codegenes.net/blog/embed-youtube-code-is-not-working-in-html/)
- **Age-restricted videos**: CyTube's FAQ says "Google removed the ability to embed age-restricted YouTube videos on third party sites." — [CyTube FAQ (calzoneman/sync wiki)](https://github.com/calzoneman/sync/wiki/Frequently-Asked-Questions)
- **Autoplay on iOS/WebKit**: a `<video>` can call `play()` without a user gesture only if it has no audio or is muted. Playback pauses if it becomes unmuted without user interaction or goes off-screen. Without `playsinline`, iPhone requires full-screen playback. — [Apple WebKit: Delivering Video Content for Safari](https://developer.apple.com/documentation/webkit/delivering-video-content-for-safari)
- **YouTube iframe autoplay pattern**: `autoplay=1&mute=1` in the embed URL plus `allow="autoplay"` on the iframe. A cross-origin iframe does not inherit the parent's autoplay permission unless it is delegated with `allow="autoplay"`. — [videobb autoplay rules guide](https://videobb.com/guides/video-player/autoplay-rules-in-browsers); [technetexperts iOS fix](https://www.technetexperts.com/youtube-iframe-ios-autoplay-fix/)
- **Quality preference**: CyTube notes that its quality preference "can no longer be automatically applied on YouTube videos" because of changes on YouTube's side. In other words, `setPlaybackQuality` no longer has an effect. — [CyTube FAQ](https://github.com/calzoneman/sync/wiki/Frequently-Asked-Questions)

### Inferences
- **Sync recipe**: the server stores `{videoId, startedAtServerMs}`. Each client loads with `loadVideoById({videoId, startSeconds: (now - startedAt)/1000})`. On each transition to PLAYING (1), and on a timer, it compares `getCurrentTime()` with the expected position and calls `seekTo(expected, true)` when drift exceeds a threshold. CyTube uses 2 s by default (see section 7). This is standard practice; getCurrentTime's precision isn't documented (see Gaps).
- **Autoplay UX**: every client needs one user gesture, such as a "Join room / Enable sound" button, before the first unmuted play. After that, `loadVideoById` on the same player object usually keeps playing on desktop browsers. iOS is stricter. Design the room so the UI says "tap to resume" whenever the player reports it is blocked or stays in -1/5.
- **Local-first gotcha**: if the app is opened as `file://`, inside Electron, in a native WebView or from a browser extension, YouTube may get no Referer and return error 153. Serve the UI over `http://localhost` or the LAN IP with a normal referrer policy. Unverified that `localhost` always passes; test it.
- **Hidden player is a terms violation, not just a technical limit**: a "Spotify-like" audio-only YouTube fallback is not allowed. The player must stay visible, on-screen and at least 200x200 px. Muted visible video plus the YouTube audio is fine. A small visible "now playing" video tile meets the rules.
- **Mobile**: friends on phones with the screen locked or the tab backgrounded will stop hearing YouTube audio. That is both because of browser behavior and because background play is banned. Treat mobile YouTube as "foreground only."
- **Pre-filtering with the Data API**: `videos.list` (1 unit) can return `status.embeddable` and `contentDetails.regionRestriction` / `contentRating`, so the app can drop unplayable videos before queueing. These field names come from well-known Data API v3 knowledge and were not re-checked in this session.

### Gaps
- `getCurrentTime()` precision and update granularity are not stated in sources reachable in this session. The official reference couldn't be fetched. Practical reports suggest sub-second updates, but this is unverified.
- Whether an `onAutoplayBlocked` event exists in the current IFrame API (I recall one was added in a recent revision) could not be confirmed. Search results didn't cover it. Check the [IFrame API revision history](https://developers.google.com/youtube/iframe_api_revision_history).
- How region-blocked videos surface in the embed (which error code) was not found.
- A claim that Safari blocks autoplay even with muted and playsinline in iOS Low Power Mode appeared in search results, but I couldn't pin it to a specific reliable source.
- Whether an embed keeps playing audio on iOS when the screen locks was not covered by any source. It is moot for compliance, since background play is banned.

## 2. Ads in embedded players: when they appear, how they break sync, detection, Premium, 2023–2026 changes, practical handling

### Takeaway
Embedded players can and do show pre-roll and other ads. Each client sees its own ads (or none), at different lengths, so the same track starts at different times per listener. The IFrame API has no documented ad state, ad-skipping and ad-blocking are explicitly banned for API clients, and Premium only removes ads in embeds when the browser sends YouTube's third-party session cookie, which is unreliable. The practical answer is to accept ads and re-sync after them: when a client reaches PLAYING, it seeks to the room position. Optionally prefer "Topic"/official audio uploads, which are often but not reliably less ad-heavy (unverified).

### Cited Findings
- **Ad blocking and ad modification are banned for API clients**: the policies bar modifying or blocking ads. One example in the guide is restricting ads from playing in your API service when they would otherwise play on YouTube or in an embedded video. — [Developer Policies](https://developers.google.com/youtube/terms/developer-policies); [Developer Policies guide](https://developers.google.com/youtube/terms/developer-policies-guide) (via search extract)
- **Ads in embeds are real and spreading**: UC Berkeley's teaching-tech office notes that "starting October 31, 2025, advertisements may start displaying on any YouTube video embedded in bCourses." That is an institutional notice, not a YouTube-wide policy statement. — [Berkeley RTL](https://rtl.berkeley.edu/node/1130)
- **No ad state in the API**: the documented states are -1, 0, 1, 2, 3, 5 only. Searches found no documented way to detect an ad via the IFrame API. — [Elfsight guide](https://elfsight.com/guides/youtube-iframe-api/) (state list); no source found for ad detection
- **Premium in embeds is unreliable**:
  - A Microsoft Q&A answer (Jan 2026) says embeds load the public web player rather than the signed-in Premium session, so PowerPoint embeds still show ads. — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5688273/how-to-remove-the-ads-from-an-embedded-youtube-vid)
  - A 2024 Hacker News discussion: Premium uses third-party cookies to suppress ads in embeds. Browsers that block third-party cookies don't send YouTube's session cookie in the iframe, so YouTube doesn't know you're Premium. — [Hacker News](https://news.ycombinator.com/item?id=40144199)
  - A GitHub issue (about October 2026) reports skippable ads in an app's embedded player despite a signed-in Premium account, while Chrome played the same page ad-free. — [aptv issue #184](https://github.com/Kimentanm/aptv/issues/184)
  - A Quora answer claims signed-in Premium users see no ads anywhere, including embeds. It cites no source and is contradicted by the reports above. — [Quora](https://www.quora.com/Do-ads-appear-on-embedded-YouTube-Videos)
- **youtube-nocookie.com "no ads" claim**: a DEV Community post claims privacy-enhanced mode (`youtube-nocookie.com`) serves no ads. This is unverified and not supported by any official source found, so treat it as doubtful. — [DEV Community](https://dev.to/js_bits_bill/ad-free-youtube-with-a-custom-player-3e7h)
- **Anti-adblock timeline**:
  - 2023: limited warning test, plus a "three strikes" policy from late 2023 that restricted playback after three warnings.
  - 2024: expanded, including automatically skipping videos to the end for ad-block users (May 2024).
  - 2025: "more systematic."
  - February 2026: reports that comments, descriptions and other features broke for some users (including Premium subscribers) who had blockers enabled.
  - Crackdown also extended to third-party apps.
  - Sources: [AlternativeTo (May 2024)](https://alternativeto.net/news/2024/5/youtube-intensifies-ad-blocker-crackdown-by-automatically-skipping-videos-to-the-end/); [PhoneArena (Feb 17, 2026)](https://www.phonearena.com/news/youtubes-war-against-ad-blockers-takes-another-feature-as-a-victim_id178279); [Gaming Bible (Feb 18, 2026)](https://www.gamingbible.com/news/youtube-update-ad-blocker-restrictions-061377-20260218); [Digital Information World (May 2026)](https://www.digitalinformationworld.com/2026/05/youtubes-ad-blocker-crackdown-has-users.html); [GSMArena](https://m.gsmarena.com/newscomm-62454p3.php). These are tech-press and commentary sources. No primary YouTube statement on embed-specific changes was found.
- **Sponsor segments are a different thing**: the RblSb/SyncTube project has a command to skip "sponsored block" segments in the active YouTube video. These are in-video sponsor reads via SponsorBlock-style data, not YouTube ads. — [RblSb/SyncTube](https://github.com/RblSb/SyncTube)

### Inferences
- **How ads break sync**: the server says the track started at T. A client with a 15 s pre-roll only begins content at T+15 s or later. With naive "play from 0" sync, that listener is 15 s behind. With "seek to room position on PLAYING," they skip the first ~15 s of the song but stay aligned. The second approach is the right default for a social room. While the ad plays, the player probably reports PLAYING or BUFFERING with a `getCurrentTime()` that doesn't move on the content timeline. A watchdog that sees "state=PLAYING but currentTime stuck near 0 for more than 2 s while the room is at 30 s" can treat it as "probably ad, show 'ad playing, will rejoin' badge." This heuristic is untested.
- **Don't fight the ad**: calling `seekTo` during the ad is likely a no-op or ignored. Any attempt to skip or hide ads violates the Developer Policies. Show a UI hint instead ("You're watching an ad; you'll rejoin at 0:42").
- **Mid-rolls**: these mostly apply to longer videos (historically 8+ minutes), so typical 3–5 min music tracks are mostly exposed to pre-rolls. This is unverified for 2026.
- **Prefer "Topic"/Art Track uploads**: auto-generated audio-only "Topic" uploads match the Spotify master in length and have no skits. Whether they carry fewer ads isn't documented, so prefer them for sync and length reasons, not ad reasons.
- **Premium as a per-friend fix**: friends with Premium may get ad-free embeds on desktop Chrome (third-party cookies still allowed by default; unverified for Dec 2026). They likely won't in Safari or Firefox with tracking protection. Advise: "if you have Premium, allow third-party cookies for the room's site." This is cheap and allowed.

### Gaps
- No official Google support page about Premium plus embeds was reachable. support.google.com wasn't fetched, and the search found only community answers.
- No primary source on whether 2025–2026 changes added ads to embeds of non-monetized videos specifically.
- How the IFrame API reports state and time during an ad is undocumented. It needs a hands-on test.

## 3. YouTube Data API v3: search cost, quota, extensions/audit, API key vs OAuth, relevant terms (no ad blocking, no audio separation, no downloading, player display, 30-day storage rule)

### Takeaway
Searches per day are still capped at about 100 per Google Cloud project at zero cost. Historically this was 100 units per search out of a shared 10,000-unit budget. Since a June 1, 2026 change, `search.list` has its own "Search Queries" bucket (default 100 calls/day), and other endpoints keep 10,000 units/day. Fetching metadata with `videos.list` costs 1 unit, which is plenty. More quota requires a compliance audit. Stored API data must be refreshed or deleted within 30 days.

### Cited Findings
- **Historical shared quota (pre-June 2026)**: `search.list` cost 100 units, a value set in November 2014, out of a default of 10,000 units/day. That is about 100 searches/day if nothing else is used. — [Data API revision history](https://developers.google.com/youtube/data/revision_history); [Quota Calculator](https://developers.google.com/youtube/v3/determine_quota_cost) (via search extract)
- **June 1, 2026 change (current)**: the API moves to granular quotas. "API calls to the videos.insert and search.list methods will be charged to their own respective quota buckets. API calls to all other methods will be charged to the existing quota bucket." The entry says this simplifies quota increases via the Quota Extension Form. — [Data API revision history](https://developers.google.com/youtube/data/revision_history) (via search extract)
- **Current default per the Quota Calculator**: "100 search.list calls, 100 videos.insert calls, and 10,000 units per day combined for all other endpoints." — [Quota Calculator](https://developers.google.com/youtube/v3/determine_quota_cost) (via search extract)
- **search.list reference page**: shows a cost of "1 unit in the Search Queries quota bucket" with 100 calls/day. Docs are partly inconsistent: some pages still say 100 units, so check the Cloud Console Quotas page for the project's real charges. — [search.list reference](https://developers.google.com/youtube/v3/docs/search/list) (via search extract)
- **videos.batchGetStats (June 3, 2026)**: a new method at 1 unit, in its own bucket with a 10,000 units/day default. — [Data API revision history](https://developers.google.com/youtube/data/revision_history) (via search extract)
- **Audit required for more quota**: "Since July 2021, all developers using YouTube's API Services must complete an API Compliance Audit in order to be granted more than the default quota allocation." The Audit and Quota Extension Form also covers search.list and videos.insert, which must be requested separately. There is an Appeals Form and there are periodic re-audits. — [Quota Calculator / getting started](https://developers.google.com/youtube/v3/getting-started) (via search extract); [YouTube API Services audit form](https://support.google.com/youtube/contact/yt_api_form)
- **30-day storage rule**: authorized data may be stored "for no longer than 30 calendar days. After 30 calendar days, the API Client must either delete or refresh the stored data." Statistics retrieved as non-authorized data (for example, subscriber counts) may not be stored more than 30 days. A user's deletion request must be honored "as soon as possible and within 7 calendar days" per the policy text; the compliance guide says 30 days, so follow the stricter 7. — [Developer Policies](https://developers.google.com/youtube/terms/developer-policies); [Developer Policies guide](https://developers.google.com/youtube/terms/developer-policies-guide) (via search extract)
- **Derived-metrics exception (June 1, 2026)**: accepted clients may keep some statistics (views, likes, subscriber counts) for up to 36 months. Titles and other data still follow the 30-day rule. Irrelevant for a hobby app, but it is a 2026 change. — [Derived metrics and data storage policy](https://developers.google.com/youtube/terms/derived-metrics-policy) (via search extract)
- **Content rules (no ad blocking, no audio separation, no background or hidden player, minimum player size)**: see sections 1–2. — [Developer Policies](https://developers.google.com/youtube/terms/developer-policies); [Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality)

### Inferences
- **Budget for 5–20 friends**: about 100 searches/day per project is fine if search runs only when a user explicitly searches (debounced, no search-as-you-type) and results are cached server-side by query string, refreshed or deleted within 30 days. Auto-matching every Spotify track the owner plays will eat the 100 searches quickly. Cache the Spotify-ID to YouTube-ID mapping (it is your own data derived from a search; keep it within the 30-day refresh rule to be safe) or use a zero-quota alternative (section 4).
- **API key vs OAuth**: an API key (no user login) is enough for `search.list` and `videos.list` on public data. OAuth is only needed for user-private data, such as a friend's YouTube playlists. Keep the API key on the server or serverless function, never in the browser bundle. Restricting the key by HTTP referrer is possible but weaker. This is general Data API knowledge, not re-checked this session.
- **Don't request an audit**: a hobby app should stay within default quota. An audit invites scrutiny of a "music app built on YouTube" use case.

### Gaps
- Whether the 100 search.list calls/day default is per project and resets at midnight Pacific time (the historical behavior) was not re-checked after the June 2026 change.
- No full text of the YouTube API Services Terms of Service (as opposed to the Developer Policies) was retrieved this session.

## 4. Zero-quota search alternatives: Invidious, Piped, ytmusicapi, YouTube.js/youtubei.js, NewPipe Extractor, yt-dlp "ytsearch:", including 2026 status and ToS/legal risk

### Takeaway
Unofficial "innertube" clients (ytmusicapi, youtubei.js) are actively maintained in late 2026 and remain the most practical zero-quota way to search or get metadata, then play through the official embed. yt-dlp-style stream extraction has become an arms race: PO tokens bound to each video, SABR-only web formats, and IP blocks. Public Invidious and Piped instances have largely collapsed. All of these violate YouTube's ToS (automated access, outside the API Services terms). Search-only use is low practical risk at friends scale. Extracting and playing streams outside the embed is clearly ToS-violating and breaks often.

### Cited Findings
- **ytmusicapi (Python, unofficial YouTube Music)**: releases through 2026 (1.11.5 Jan, 1.12.0 Apr, 1.12.2 Aug 8, 2026, docs tagged 1.12.3 on Sep 16, 2026). A development build 1.12.4.dev7 is dated Nov 4, 2026, so it is actively maintained. — [ytmusicapi docs (latest PDF)](https://ytmusicapi.readthedocs.io/_/downloads/en/latest/pdf/); [ytmusicapi docs (stable PDF)](https://ytmusicapi.readthedocs.io/_/downloads/en/stable/pdf/); [piwheels](https://www.piwheels.org/project/ytmusicapi/)
- **youtubei.js / YouTube.js (JS/TS, unofficial innertube client)**: v18.0.0 (Aug 13, 2026), v18.1.0 (Sep 22, 2026), and v18.3.0 listed as latest on npm, published about two months before this search. Actively maintained; mirror dates don't perfectly match npm. — [npm youtubei.js](https://www.npmjs.com/package/youtubei.js?activeTab=readme); [Yarn mirror changelog](https://classic.yarnpkg.com/en/package/@np-dev/youtubei-js)
- **yt-dlp PO tokens (official wiki, last edited Jul 12, 2026)**:
  - A Proof-of-Origin token is required by some clients. Without it, requests may get HTTP 403 "or the account or IP may be blocked."
  - The `web` client needs tokens for subs and GVS, and "only SABR formats" are available.
  - `web_embedded` needs no token, but only embeddable videos are available.
  - `tv` needs no token, but formats are DRM-protected without cookies and sometimes SABR-only.
  - `android_vr` needs no token, but "made for kids" videos are unavailable.
  - YouTube "now binds PO Tokens to the video ID," so manual extraction is no longer recommended. Use the `bgutil-ytdlp-pot-provider` plugin (maintained by a yt-dlp maintainer).
  - Tokens may last as little as 12 hours.
  - Source: [yt-dlp PO Token Guide](https://github.com/yt-dlp/yt-dlp/wiki/PO-Token-Guide)
- **SABR breakage, late 2026**: yt-dlp prints "forcing SABR streaming" then HTTP 403. In early November 2026 some sessions still failed with `web_embedded` even with a provider installed (yt-dlp issue #17989). This is an SEO-style site; verify on the issue tracker. — [ytdlp.org fix-403-sabr guide](https://ytdlp.org/guides/fix-403-sabr)
- **SABR support location**: an October 2026 roundup says SABR support is "still outside stable," living on a pre-release line. — [HuntAPI blog (Oct 2026)](https://www.huntapi.com/blog/yt-dlp-platforms-october-2026)
- **Invidious**: the public instance list reportedly collapsed "from dozens to just 3" due to YouTube IP blocking, and the project now recommends self-hosting. — [selfhosting.sh comparison](https://selfhosting.sh/compare/invidious-vs-piped/); [DEV Community](https://dev.to/selfhostingsh/invidious-vs-piped-4ijn)
- **Invidious, historical (about 2024)**: may work on residential IPs, but not on datacenter IPs. — [Chipp.in](https://chipp.in/entertainment/you-cant-use-invidious-anymore-to-watch-youtube-videos/)
- **Piped**: about 15 surviving public instances. It "holds up better than Invidious" because its proxy layer often still delivers when Invidious returns 403. These are blog sources and counts differ; check live instance lists. — [selfhosting.sh](https://selfhosting.sh/compare/invidious-vs-piped/); [SumGuy (2026 status)](https://sumguy.com/invidious-piped-redlib-nitter-2026/)

### Inferences
- **Search/metadata only (recommended zero-quota path)**: use ytmusicapi (Python) or youtubei.js (Node, which fits a JS serverless or local server) to search YouTube Music "songs." These return audio-only Topic/Art Track video IDs with durations. Pass the ID to the official IFrame embed. Playback then stays compliant and ad-bearing as the policies require. The search step still violates YouTube's general ToS (automated access without permission), but practical risk at about 20 users from a home IP is low. The worst plausible outcome is temporary IP throttling, CAPTCHA, or a breaking change that needs a library update.
- **Stream extraction (yt-dlp, Piped/Invidious proxying, NewPipe-style)**: this avoids ads and enables audio-only, but it directly violates the Developer Policies (separating audio, bypassing ads, downloading) and YouTube's ToS. In 2026 it also needs PO-token providers, breaks every few weeks and gets datacenter IPs blocked, which makes serverless hosting even less viable. Not recommended. Label it clearly as ToS-violating.
- **yt-dlp "ytsearch:"**: possible for search only (`yt-dlp "ytsearch5:artist title" --flat-playlist -J` style). It is heavyweight (Python, frequent updates) compared to ytmusicapi or youtubei.js. Search alone likely needs no PO token. Unverified.
- **Fallback chain**: unofficial client search, then (if it breaks) the official Data API search.list (100/day), then manual paste of a YouTube URL by the DJ. Manual paste costs nothing and is always compliant.
- **YouTube ToS wording**: from memory, not re-fetched this session (verify): YouTube's Terms forbid accessing the Service "using any automated means (such as robots, botnets or scrapers)" except public search engines or with prior written permission. This is what makes innertube clients ToS-violating even for search only.

### Gaps
- NewPipe Extractor's 2026 status was not researched. It is a Java library used by NewPipe and PipePipe and is less convenient for a web app.
- No authoritative live counts of Invidious or Piped instances. Only blog figures were found, and they conflict in places.
- No source found on YouTube taking legal action against hobby or friends-scale users of innertube libraries. Legal risk there appears to be ToS or account-level, not litigation, but I found no data either way.
- The YouTube Terms of Service text was not fetched this session.

## 5. Matching a Spotify track to a YouTube video

### Takeaway
YouTube doesn't expose ISRCs via the Data API, so matching is heuristic. Search for "artist – title" (ideally YouTube Music "songs" via ytmusicapi or youtubei.js, which favors Topic/Art Tracks). Score candidates on fuzzy title/artist similarity plus a duration tolerance (open-source tools use ±4 s to ±15 s), and penalize "live," "remix," "sped up" and similar. Cache the result. Odesli/song.link is an alternative, covered by another researcher.

### Cited Findings
- **spot2ytm**: "strict duration tolerance (±4s)" plus fuzzy title/artist matching, and it queries YouTube Music by ISRC first. The ISRC lookup goes through YouTube Music's own search, not the Data API, and wasn't independently verified. — [spot2ytm](https://github.com/shamsghani/spot2ytm)
- **spotify-ytmusic-sync**: uses a "duration tolerance filter (±15s)." — [chaos-152/spotify-ytmusic-sync](https://github.com/chaos-152/spotify-ytmusic-sync)
- **spyt**: scores candidates by title, artist and duration. — [spyt](https://github.com/jacopo-degattis/spyt)
- **carmen**: weights the score as 0.55 title + 0.30 artist + 0.15 duration similarity, with normalization for "remastered" and "live" variants. — [carmen PR #1](https://github.com/superhexa/carmen/pull/1)
- **Other tool**: fuzzy matching, multilingual support and duplicate detection. — [Gladiators-fury/Spotify-to-YouTube-Music](https://github.com/Gladiators-fury/Spotify-to-YouTube-Music)

### Inferences
- **Recommended pipeline**:
  1. Spotify gives title, artists, duration_ms and ISRC.
  2. Try a YouTube Music "songs" search (ytmusicapi/youtubei.js; optionally try the ISRC string as the query first).
  3. Pick the top candidate with |duration difference| ≤ 3–5 s and a fuzzy artist match.
  4. If none qualifies, fall back to a general search for "artist title official audio," then "artist title," with the same scoring.
  5. Store the mapping.
- **Duration is a tiebreaker, not proof**: many songs share durations. Title and artist similarity must carry most of the weight, as carmen's weights show.
- **Prefer, in order**: "Artist - Topic" channel upload (Art Track; same master as Spotify), then the official artist or VEVO "Official Audio," then the official music video, last.
- **Let the DJ fix it**: allow the DJ or any listener to "fix match" by pasting a YouTube URL. Cheap, and fixes the long tail.

### Gaps
- No source confirmed how reliably "Topic" uploads match Spotify durations, though they are generally the same master.
- Odesli/song.link was deliberately not researched here, per the assignment.

## 6. Audio/video sync differences between YouTube and Spotify versions of the same song

### Takeaway
The same "song" can differ by seconds to minutes: music videos often have cold opens, skits, outros or extended edits, while Topic/Art Track uploads usually match the streaming master. Apps handle this by preferring audio-only uploads and filtering by duration. A synced room should treat YouTube and Spotify listeners as two separate timelines that share a start time, not as sample-accurate equivalents.

### Cited Findings
- Open-source Spotify-to-YouTube tools filter candidates by duration (±4 s to ±15 s) and normalize "live" and "remastered" variants, precisely because versions differ. — [spot2ytm](https://github.com/shamsghani/spot2ytm); [chaos-152/spotify-ytmusic-sync](https://github.com/chaos-152/spotify-ytmusic-sync); [carmen PR #1](https://github.com/superhexa/carmen/pull/1)
- CyTube's default sync tolerance is 2 s, and users on slow connections are advised to raise it to 5–10 s. This shows "roughly in sync" (seconds) is the accepted norm for watch-together apps. — [CyTube 3.0 User Guide](https://github.com/calzoneman/sync/wiki/CyTube-3.0-User-Guide)

### Inferences
- **Room timeline**: the room clock should define "track started at T, nominal length L" (from the DJ's chosen source). Spotify listeners seek to (now−T) in the Spotify track. YouTube listeners seek to (now−T) in the matched video, plus an optional per-mapping offset (for example, +12 s to skip a music-video intro) that the matcher or a user can set.
- **Track end**: advance the queue on the server-side timer (start + Spotify duration, or the DJ's source duration), not on each client's ENDED event. A YouTube version that is 20 s longer gets cut, and a shorter one shows silence or the next track early.
- **Duration window**: only accept YouTube matches within a small window of the Spotify duration (about ±5 s). This removes most skit-laden music videos automatically.
- **Precision**: exact sample alignment between Spotify and YouTube isn't achievable or necessary. Masters can differ by fractions of a second of leading silence. Target ±1–2 s.

### Gaps
- No source was found on how commercial "listen together" apps (for example, Discord activities, Turntable-style revivals, JQBX) align cross-service versions. No documentation surfaced.
- No measured data on typical duration deltas between Topic uploads and Spotify masters.

## 7. Open-source synced-YouTube projects and how they implement sync and handle ads

### Takeaway
CyTube (calzoneman/sync, Node.js, MIT) is the mature reference. It uses a server-authoritative timeline, broadcasts the current time, and each client seeks when it drifts past a user-configurable threshold (default 2 s). It runs each viewer's own official embed, so ads are simply absorbed by the drift-correction loop rather than handled specially. Lighter options include RblSb/SyncTube (Haxe/Node, MIT, local-run friendly) and many small "SyncTube" watch-party repos built on Socket.IO plus the IFrame API.

### Cited Findings
- **CyTube**:
  - It succeeded Synchtube after that service shut down and is maintained in the open at [github.com/calzoneman/sync](https://github.com/calzoneman/sync).
  - Node.js server; syncs YouTube (single videos and playlists) plus other sources.
  - Public instance at cytu.be; MIT license per a fork's README.
  - Source: [Zendot overview of CyTube](https://www.zendot.org/en/posts/calzoneman-sync); [fork with license](https://github.com/JefOliveira90/cytube-sync)
- **CyTube sync mechanism**: the "synch threshold" is "the number of seconds representing how close your video will be synchronized with the server." The default is 2 s. Smaller values mean tighter sync but frequent seeking, and the guide suggests 5–10 s on slow connections. A separate toggle disables sync entirely, which some poor-connection users do "to avoid excessive buffering due to constantly seeking forward." — [CyTube 3.0 User Guide](https://github.com/calzoneman/sync/wiki/CyTube-3.0-User-Guide); [CyTube user-settings doc](https://github.com/calzoneman/sync/blob/3.0/docs/user-settings.md)
- **CyTube's YouTube limits**: age-restricted embeds are no longer possible, and the quality preference can no longer be applied automatically. — [CyTube FAQ](https://github.com/calzoneman/sync/wiki/Frequently-Asked-Questions)
- **RblSb/SyncTube**: "lightweight modern implementation with a very easy way to run locally," MIT, single-channel, with a command to rewind or skip a sponsored block in the active YouTube video. — [RblSb/SyncTube](https://github.com/RblSb/SyncTube)
- **Other watch-party repos**: for example, one built with "authoritative server state, sub-second playback sync, live chat, … voting queue, and role-based access control (Host, Moderator, Participant)," using the YouTube IFrame Player API. — [shubham9935/SyncTube](https://github.com/shubham9935/SyncTube); [rnikoopour/SyncTube](https://github.com/rnikoopour/SyncTube)
- **Ads**: no source found describing ad-specific handling in CyTube or the others.

### Inferences
- **Copy CyTube's model**: server holds `{mediaId, startTime/paused, currentTime}` and broadcasts on change and periodically (CyTube historically every few seconds). Each client corrects only when |drift| > threshold (2 s default, user-adjustable). An ad delays a client, and once content starts, drift exceeds the threshold, so the client seeks forward. That is the de facto ad handling.
- **Reference implementations**: RblSb/SyncTube's "run locally" focus fits the local-first, LAN-first phase well. A shubham9935-style feature set (queue, voting, roles) is close to the Plug.dj feature set. Either is a good reference before writing from scratch.
- **Skip-vote**: the room's skip-vote, a Plug.dj "meh," is the user-level remedy for a bad match or an unplayable (101/150/153) video. Auto-skip on `onError` for the affected client, and tell the DJ.

### Gaps
- CyTube's exact server broadcast interval and client correction code weren't read this session. The GitHub source wasn't fetched.
- No source found on how any of these projects detect or display "ad in progress."
