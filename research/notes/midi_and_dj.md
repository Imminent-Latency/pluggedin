# MIDI Support and "Bring Your Own Deck" Live DJing for a Small Listen-Together Web App (state as of 2026-12-12)

Method note: research done on 2026-12-12. Several primary sites could not be fetched directly from this research session (blocked by the network sandbox): caniuse.com, developer.mozilla.org, mixxx.org, livekit.com, newsroom.spotify.com, developers.google.com, developers.soundcloud.com, webaudio.github.io. For those, facts come from search-engine summaries of the pages, from MDN's raw browser-compat-data on GitHub (the data behind MDN and caniuse tables), from GitHub-hosted sources (Mixxx CHANGELOG, Mixxx manual source, PR pages), and from a live `npm view` query against the npm registry run on 2026-12-12. Where a claim rests only on a search summary or a third-party blog, it is flagged.

## 1. Web MIDI API (and Web HID): browser support, permissions, SysEx, libraries, simple uses in the app

### Takeaway
As of December 2026, Web MIDI works in Chromium browsers on desktop and Android (Chrome 43+; Edge, Opera, Samsung follow Chrome) and in desktop Firefox 108+ (through an auto-generated "site permission add-on" prompt). Safari on macOS and every browser on iOS still have no Web MIDI, per MDN's compat data, and the WebKit tracking bug is still open. Since Chrome 124 every MIDI request shows a permission prompt, not only SysEx requests. WEBMIDI.js (v3.3.1, Apache-2.0, updated Sept 2026) is still maintained, and Web HID is desktop Chromium only. So "MIDI as a remote control" is easy for friends on Chrome, Edge, or Firefox desktop, but iPhone/iPad and Safari users are left out.

### Cited Findings
**Browser support (from MDN browser-compat-data, main branch, fetched 2026-12-12):**
- `MIDIAccess`: Chrome 43; Edge, Opera, Chrome Android, Samsung Internet and Android WebView "mirror" Chrome; Firefox desktop 108; **Firefox Android not supported**; **Safari not supported** (impl_url points to WebKit bug 107250); Safari iOS mirrors Safari (not supported). — [MDN browser-compat-data: api/MIDIAccess.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/MIDIAccess.json)
- MDN compat data has a Firefox partial-implementation note on the `statechange` event (onstatechange never fires), so hot-plug detection may need polling in Firefox. — [MDN browser-compat-data: api/MIDIAccess.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/MIDIAccess.json)
- Conflicting sources: a few 2026 blogs claim Safari 16.4+ or 18+ supports Web MIDI on macOS/iPadOS. — [midi.aidxn.com (2026)](https://midi.aidxn.com/blog/webmidi-browser-only-gamepad/); [midee.app 2026 guide](https://midee.app/blog/playing-your-midi-keyboard-in-the-browser/). These claims are **contradicted** by MDN's compat data (above) and by compatibility trackers that list Safari macOS and iOS as unsupported in every version. — [TestMu AI: Web MIDI browser support](https://www.testmuai.com/learning-hub/web-midi-api-browser-support/); [TestMu AI: midi on Safari](https://www.testmuai.com/web-technologies/midi-safari/). One blog says WebKit bug 107250 (opened January 2013) is still in "NEW" status (secondary source, not verified directly). MDN's data is the most authoritative source here, so treat Safari and iOS as **unsupported**.

**Firefox gating:**
- Firefox ships Web MIDI as "Add-On-Gated WebMIDI". When a site calls `requestMIDIAccess`, Firefox automatically generates a site-permission add-on and offers it to the user (when at least one MIDI device is connected). Sites don't need any Firefox-specific code. — [Mozilla dev-platform: Intent to ship: Add-On-Gated WebMIDI](https://groups.google.com/a/mozilla.org/g/dev-platform/c/15O04X2jE28)
- Search-result snippets from Mozilla Bugzilla show that with no MIDI device detected, the call is rejected with a SecurityError ("WebMIDI requires a site permission add-on to activate"), and the Firefox 108 prompt read "Device access can be enabled by installing an add-on." — [Mozilla Bugzilla search results, e.g. bug 1802176](https://bugzilla.mozilla.org/show_bug.cgi?id=1802176) (snippet-level, the exact bug for each quote was not verified)

**Permissions:**
- Chrome moved the whole Web MIDI API behind a user permission prompt starting in Chrome 124. Before that, only SysEx access needed a prompt. — [Chrome for Developers: "Access to MIDI devices now requires user permission"](https://developer.chrome.com/blog/web-midi-permission-prompt?hl=en)

**Libraries:**
- `webmidi` (WEBMIDI.js) is at **v3.3.1**, Apache-2.0 license, last published 2026-09-15 (npm registry query, 2026-12-12). — [npm: webmidi](https://www.npmjs.com/package/webmidi). Older search results that list 3.1.12 or 3.1.16 as latest are out of date. — [Snyk: webmidi](https://security.snyk.io/package/npm/webmidi/3.1.2)
- WEBMIDI.js v3 added Node.js support (through the `jzz` module) and ships TypeScript definitions. — [unpkg: webmidi 3.1.12 README](https://unpkg.com/webmidi@3.1.12/README.md)

**Web HID (for controllers that aren't class-compliant MIDI):**
- `HID`: Chrome 89 desktop, with Edge and Opera mirroring Chrome. **Not supported** in Chrome Android, Firefox, Safari, or Safari iOS. Still marked experimental. — [MDN browser-compat-data: api/HID.json](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/HID.json)
- Real DJ hardware does use HID: for example, Mixxx's 2.6 changelog touches the HID mapping for the Native Instruments Traktor Kontrol Z1. — [Mixxx CHANGELOG.md](https://raw.githubusercontent.com/mixxxdj/mixxx/main/CHANGELOG.md)

### Inferences
- **Practical support matrix for the friend group:** Chrome, Edge, Brave, or Opera on Windows/macOS/Linux/ChromeOS/Android works. Desktop Firefox works after an add-on-style prompt. Safari and anything on iPhone/iPad does not work. MIDI features should therefore be progressive enhancement: hide the MIDI panel when `navigator.requestMIDIAccess` is undefined.
- **Secure context:** the Web MIDI spec marks `requestMIDIAccess` as `[SecureContext]` (HTTPS or `localhost` required) and adds a `midi` permissions-policy feature, so embedding the app in an iframe would need `allow="midi"`. This is standard spec text, but the spec page (webaudio.github.io/web-midi-api) could not be fetched from this session. The app needs HTTPS anyway for the Spotify SDK (EME), so this costs nothing extra.
- **SysEx:** the room-remote use case doesn't need SysEx. Request `{sysex: false}` to keep the prompt light. SysEx only matters for things like reading or writing controller presets or advanced LED and screen control.
- **Simple, high-value uses (Phase A):**
  - Map pads or buttons to room actions such as woot, meh, grab/save, skip (DJ or mod only), and join/leave the DJ queue. These are just Note On / Control Change messages turned into the same WebSocket events the UI buttons already send.
  - Map a knob or fader to *local* listener volume (`player.setVolume` on Spotify, YouTube, or SoundCloud; see section 2).
  - Map pads to a **soundboard** (air horn, rewind, "wheel up"). These play locally with Web Audio (`AudioBufferSourceNode`) from CC0 or self-made samples. To make everyone hear them, broadcast a "play sample X at server time T" event and have every client play its own copy, which keeps the app's "sync the what and when, not the audio" model.
  - Light up controller LEDs to show state (your turn as DJ, woot count) by sending MIDI out messages.
  - A small "MIDI learn" UI (press a control, click an action, save to localStorage) saves writing per-controller mappings. Mixxx's mapping XML/JS (section 4) could serve as a reference for common controllers' note/CC numbers.
- **Web HID** is only worth it for a specific non-MIDI controller someone owns. It's Chromium-desktop-only and needs per-device report parsing, so it's low priority.

### Gaps
- Could not fetch the W3C Web MIDI spec or MDN pages directly to quote the current `[SecureContext]` text, permissions-policy name, or spec maturity level (Working Draft vs. Candidate Recommendation) as of Dec 2026.
- Did not confirm whether Firefox still requires a device to be connected *before* the request or whether the add-on gating has been relaxed since Firefox 108. MDN's compat data still lists only "108" without notes.
- No primary WebKit statement from 2025–2026 on whether Safari will ever implement Web MIDI. Historically WebKit has cited fingerprinting concerns, but that wasn't re-verified in this session.

## 2. The fundamental limit: DRM'd and iframe players don't expose raw audio; what controls do exist; streaming services inside DJ software (2025–2026)

### Takeaway
Spotify (Web Playback SDK, which decrypts through EME/Widevine inside the browser's CDM), YouTube (cross-origin iframe), and SoundCloud (cross-origin widget iframe) give page JavaScript **transport and volume control only**: play, pause, seek, and volume. They never give access to audio samples. So real beatmatching, EQ, filters, effects, and time-stretching on those streams are impossible in the browser. The most you can do is a "fake crossfade" by ramping `setVolume` on two players. Spotify also cut new apps off from its Audio Features and Audio Analysis endpoints (BPM, key, beat grid) on 2024-11-27. Spotify streaming did return to commercial DJ software on 2025-09-24 (rekordbox, Serato, and djay; Premium required; 51 markets), but only inside those paid or closed apps, never through public APIs. Every streaming-in-DJ-software option (Spotify, Apple Music, TIDAL, SoundCloud Go+/DJ, Beatport/Beatsource) needs a paid subscription. Mixxx, the only open-source option, uses local files.

### Cited Findings
**Spotify Web Playback SDK / DRM:**
- The SDK needs cross-origin iframes to allow `encrypted-media` and `autoplay` (because of Chrome's Feature/Permissions Policy), and playback licenses come from a Widevine license endpoint (`api.spotify.com/v1/widevine-license/...`). Spotify staff say the SDK isn't supported in Electron. — [Spotify Web Playback SDK docs](https://developer.spotify.com/documentation/web-playback-sdk); [Spotify community: WebSDK 500 error on license endpoint](https://community.spotify.com/t5/Spotify-for-Developers/WebSDK-500-error-on-license-endpoint-after-successful-device/m-p/6975176/highlight/true); [Spotify community: DRM might not be available from unsecure contexts](https://community.spotify.com/t5/Spotify-for-Developers/DRM-might-not-be-available-from-unsecure-contexts/m-p/5978115/highlight/true)
- EME is the browser's interface to a Content Decryption Module (CDM). Decryption happens in the CDM, not in page script. — [web.dev: An introduction to Encrypted Media Extensions](https://web.dev/eme-basics)
- The search also surfaced the point that the SDK must not be used in commercial projects without Spotify's prior written approval (legal detail is for the other researcher). — [Spotify Web Playback SDK docs](https://developer.spotify.com/documentation/web-playback-sdk)
- **Spotify removed Audio Features / Audio Analysis access for new apps on 2024-11-27.** Apps registered on or after that date, and development-mode apps without a pending extension request, can no longer call Audio Features, Audio Analysis, Recommendations, Related Artists, and some other endpoints. Affected apps get HTTP 403. — [Spotify for Developers blog, 2024-11-27](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api); [TechCrunch, 2024-11-27](https://techcrunch.com/2024/11/27/spotify-cuts-developer-access-to-several-of-its-recommendation-features); [Spotify community: audio-features 403](https://community.spotify.com/t5/Spotify-for-Developers/Web-API-Get-Track-s-Audio-Features-403-error/td-p/6654507)

**YouTube IFrame player:**
- The IFrame Player API lets you embed a player and control it with JavaScript over postMessage. Google recommends setting the `origin` parameter. — [YouTube IFrame Player API reference](https://developers.google.com/youtube/iframe_api_reference) (via search summary; page not fetchable from this session)
- `setVolume(0–100)` is documented in third-party wrappers that mirror the official API. — [socket.dev: youtube-iframe-ctrl](https://socket.dev/npm/package/youtube-iframe-ctrl)

**SoundCloud widget:**
- The SoundCloud HTML5 Widget API (`SC.Widget`) provides play/pause/seekTo/setVolume/getPosition plus events. — [SoundCloud Widget API docs](https://developers.soundcloud.com/docs/api/html5-widget) (**not re-verified in this session**; host blocked)

**Spotify and DJ software, timeline:**
- **July 2020:** Spotify cut DJ-app access (djay and others). **2025-09-24:** Spotify Premium was integrated into desktop rekordbox, Serato, and Algoriddim djay in 51 markets. Premium is required. Standalone hardware and CDJ/XDJ support were "not yet on the roadmap". Markets in Africa, Latin America, and the Middle East were excluded at launch. — [Spotify Newsroom, 2025-09-24](https://newsroom.spotify.com/2025-09-24/dj-software-integration-premium); [TechCrunch, 2025-09-24](https://techcrunch.com/2025/09/24/spotify-now-integrates-directly-with-dj-software-from-rekordbox-serato-and-djay); [DJ TechTools, 2025-09-24](https://djtechtools.com/2025/09/24/spotify-finally-slides-into-rekordbox-serato-and-algoriddim-djay-again-for-better-or-worse/); [MusicRadar](https://www.musicradar.com/music-tech/dj-software/after-5-years-spotify-streaming-returns-to-dj-software-but-theres-a-catch); [Digital DJ Tips](https://www.digitaldjtips.com/spotify-comes-to-dj-software/)
- **2025-12-11:** a Spotify Newsroom update says Premium users can now also mix Spotify in rekordbox for iOS/Android and djay for iOS/Android. — [Spotify Newsroom tag: DJ software integration](https://newsroom.spotify.com/tag/dj-software-integration) (search summary)
- Feature limits on streamed tracks: Serato disables stem separation for Spotify and Apple Music streams, djay disables Neural Mix for Apple Music, Spotify, and TIDAL, and offline caching isn't available for Spotify in djay. — [DJ.Studio: DJ Software for Streaming in 2026](https://dj.studio/blog/dj-software-streaming-comparative-benchmark) (third-party)

**Other streaming services in DJ software (2025–2026, mostly third-party guides):**
- **Apple Music** is described as the most widely supported consumer service, working in djay, Serato, rekordbox (version 7.1+), and Engine DJ. Serato and rekordbox added it in 2025. — [Club DJ Software: DJ with Apple Music in 2026](https://www.clubdjsoftware.com/blog/how-to-dj-with-apple-music) (third-party)
- **TIDAL** is reported in Serato, rekordbox, djay, VirtualDJ, Engine DJ, and DJUCED, and in every major app except Traktor. — [Club DJ Software: DJ with TIDAL in 2026](https://www.clubdjsoftware.com/blog/can-you-dj-with-tidal) (third-party)
- **SoundCloud:** Go+ is listed at $10.99/month with 256 kbps AAC and DJ-software support. A separate "SoundCloud DJ" plan at $19.99/month adds offline playback. Serato's own page still quotes $9.99/month, which is probably outdated. — [Club DJ Software: DJ with SoundCloud 2026](https://www.clubdjsoftware.com/blog/can-you-dj-with-soundcloud); [Serato: Music Streaming in Serato DJ Pro](https://serato.com/dj/pro/music-streaming); [Digital DJ Tips: best streaming services for DJs 2026](https://www.digitaldjtips.com/best-music-streaming-services/)
- **Beatport Streaming:** the Essential tier ($10.99/month) reportedly **doesn't** work in DJ software. Advanced ($15.99/month) does, at 128 kbps AAC, and Professional is 256 kbps AAC. Prices conflict between sources. — [Loop: Beatport streaming guide](https://music.loop.fans/guides/streaming-services-guide-beatport-pricing); [Serato streaming page](https://serato.com/dj/pro/music-streaming). A claim that Beatport and Beatsource merged into one platform launching March 2026 appears in a blog but is **unverified** against a primary source. — [The DJ Mixtape](https://thedjmixtape.com/beatport-beatsource-or-soundcloud-go/)
- **Which require paid subscriptions:** all of them. Spotify needs Premium. Apple Music, TIDAL, SoundCloud Go+/DJ, and the DJ-capable Beatport/Beatsource tiers are all paid. The DJ software is also often paid: rekordbox has a free plan and paid tiers reported at $12/$18/$36 per month. — [Digital DJ Pool: Serato vs Rekordbox 2026](https://digitaldjpool.com/blog/serato-vs-rekordbox/) (third-party)

### Inferences
- **What the room can do with embedded players:** play, pause, seek (to start a track at "server time minus offset" for sync), per-listener volume, and mute. A **fake crossfade** is possible by loading the next track in a second hidden player (two YouTube iframes, or YouTube to SoundCloud) and ramping `setVolume` down on one and up on the other over 5–10 seconds. With Spotify this is awkward because one SDK `Player` is one Connect device playing one track at a time, so a Spotify-to-Spotify crossfade would need two device instances (untested, and probably unreliable). There is no tempo matching, no EQ, and no effects. Volume ramps are also quantized and postMessage-timed, so they will sound "radio fade", not "DJ mix".
- **BPM display for Spotify tracks** is no longer available to a new hobby app through Spotify's API (2024-11-27 change). Any BPM or key info would have to come from user input or from analysing local or free-licensed audio (section 3).
- **Why commercial DJ apps can do it and you can't:** Spotify, Apple, and TIDAL now license decrypted streams to specific partner apps (rekordbox, Serato, djay and others) under private agreements. There is no public or open-source path. Mixxx, being GPL open source, isn't among them (see section 4), so open source plus streaming catalogs doesn't exist as a DJ workflow.
- A friend who already pays for Spotify Premium plus rekordbox, Serato, or djay can DJ with Spotify *locally*. Getting that audio to the room means re-broadcasting it (section 3, option 2), which raises the licensing/ToS question the legal researcher covers.

### Gaps
- Could not fetch Google's YouTube IFrame API page or SoundCloud's widget docs to quote the exact current method signatures (setVolume range, seekTo semantics) as of Dec 2026.
- Prices for SoundCloud Go+/DJ, Beatport/Beatsource, and rekordbox tiers come from third-party blogs and conflict. Official 2026 price pages weren't verified.
- Couldn't confirm whether Spotify's DJ integration expanded beyond rekordbox, Serato, and djay (e.g., to VirtualDJ, Engine DJ, Traktor) during 2026.

## 3. "Bring your own deck" architecture options, ranked by complexity

### Takeaway
1. **Metadata only** is the cheapest. The DJ plays from Mixxx, rekordbox, or Serato locally, and the app only shows "now playing". On its own this doesn't let friends hear the mix: having each browser look the track up on Spotify or YouTube would lose the DJ's transitions. So in practice metadata is a companion to a live audio feed. Mixxx sends artist and title to Icecast automatically. OSC now-playing output exists only in an unmerged Mixxx PR.
2. **Live audio broadcast** is the real "friend DJs live" feature. Mixxx connects natively to a self-hosted Icecast (MP3 or Ogg Vorbis, roughly 4–10 s latency). Alternatively, the DJ's browser sends audio over WebRTC (sub-second) through self-hosted LiveKit (Apache-2.0) or mediasoup (ISC), or through LiveKit Cloud's free Build tier (hard-capped).
3. **In-browser decks with local or free-licensed files** is the most work but fully open: many open-source Web Audio DJ prototypes exist, plus maintained BPM detection (web-audio-beat-detector, realtime-bpm-analyzer) and time-stretch libraries (SoundTouchJS, Rubber Band WASM, with GPL caveats).

### Cited Findings
**Option 1: metadata only**
- Mixxx Live Broadcasting sends the artist and title of the playing file by default. Custom metadata can be set, Shoutcast title templates support `$artist`, `$title`, `$album`, `$year`, `$genre`, `$bpm`, and the manual warns that "updating Ogg Vorbis metadata dynamically can cause listener glitches and disconnections." — [Mixxx manual source: Live Broadcasting chapter](https://github.com/mixxxdj/manual/blob/main/source/chapters/livebroadcasting.rst)
- Mixxx OSC: the first "OSC in Mixxx" PR (#13714) was **closed 2025-01-14** as superseded. — [mixxxdj/mixxx PR #13714](https://github.com/mixxxdj/mixxx/pull/13714). Its successor, PR #14388 ("OSC Tree/Branch/Leaf LIBLO"), is an **open draft with no milestone**, last activity 2026-10-20. It implements liblo-based OSC send and receive mapped to Mixxx controls, plus a push of **now-playing track info (artist, title, location, album, BPM)** when a track loads. — [mixxxdj/mixxx PR #14388](https://github.com/mixxxdj/mixxx/pull/14388)
- The 2.6 and 2.7 changelog sections contain no OSC entries. — [Mixxx CHANGELOG.md](https://raw.githubusercontent.com/mixxxdj/mixxx/main/CHANGELOG.md)

**Option 2: live audio broadcast**
- Mixxx supports Icecast 1, Icecast 2, and Shoutcast 1 servers (Shoutcast 2 through the v1 protocol if a stream name is set). Codecs are MP3 and Ogg Vorbis for Icecast and MP3 only for Shoutcast, and 128 or 160 kbps is "common". The manual also notes that Icecast/Shoutcast use two ports (e.g., 8000 and 8001), that port forwarding may be needed, and that Mixxx doesn't need to run on the server machine. — [Mixxx manual source: Live Broadcasting](https://github.com/mixxxdj/manual/blob/main/source/chapters/livebroadcasting.rst)
- Recent broadcasting fixes: 2.6.0 "Broadcasting: improve Network clock underrun compensation", and 2.5.7 (unreleased) "Fix broadcasting using libshout-idjc >= 2.4.6". — [Mixxx CHANGELOG.md](https://raw.githubusercontent.com/mixxxdj/mixxx/main/CHANGELOG.md)
- **Icecast latency:** the default 64 KB buffer is about 4 seconds at 128 kbps MP3, and players buffer another 1–2 s before starting. Smaller buffers lower latency but risk dropouts. — [Infomaniak KB: radio streaming latency](https://www.infomaniak.com/en/support/faq/1364/synchronization-and-audio-stream-latency-lag-with-webradio-sound). Icecast's burst-on-connect can be disabled to cut the initial delay. — [Icecast mailing list (2015)](https://lists.xiph.org/pipermail/icecast/2015-February/013133.html); [Icecast mailing list: On low latency (2022)](https://lists.xiph.org/pipermail/icecast/2022-June/015790.html)
- **WebRTC latency** is typically about 200–500 ms, up to about 1 s depending on geography and relays. It buffers little, so it's more sensitive to packet loss. — [Shoutcast Net: RTMP vs WebRTC](https://www.shoutcastnet.com/school/rtmp-vs-webrtc-low-latency.php); [Shoutcast Net: WebRTC vs HLS](https://www.shoutcastnet.com/blogs/webrtc-vs-hls-low-latency-streaming-comparison.php) (vendor sources)
- **Capturing the DJ's audio in a browser:** `getDisplayMedia` has a `systemAudio` option (Chrome 105+ desktop, default "include"). Chrome's docs say it offers audio with tabs and windows. Firefox and Safari don't support `systemAudio`. — [Chrome for Developers: screen sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls); [caniuse: getDisplayMedia systemAudio](https://caniuse.com/mdn-api_mediadevices_getdisplaymedia_systemaudio_option). On macOS, system-audio capture through `getDisplayMedia` reportedly arrived in **Chrome 141 on macOS 14.2+** (single developer's test). — [addpipe blog](https://blog.addpipe.com/getdisplaymedia-allows-capturing-the-screen-with-system-sounds-on-chrome-on-macos/). Chrome's docs and the addpipe post disagree on whether screen (vs. window) capture includes audio.
- **LiveKit:** the server is **Apache-2.0**, distributed as a single binary with Docker images and Helm charts, and `livekit-server --dev` runs with placeholder keys. — [GitHub: livekit/livekit](https://github.com/livekit/livekit). `livekit-client` is v2.26.3, Apache-2.0, published 2026-12-11 (npm query). — [npm: livekit-client](https://www.npmjs.com/package/livekit-client)
- **LiveKit Cloud free "Build" plan:** $0, no credit card, and the included allowance is a **hard cap** (requests fail once exceeded, no overage billing). Docs list a 100-participant concurrency limit, and the paid Ship plan is about $50/month. — [LiveKit pricing](https://livekit.com/pricing); [LiveKit docs: quotas & limits](https://docs.livekit.io/deploy/admin/quotas-and-limits/) (via search summary; site not fetchable). Third-party sites claim Build includes 5,000 WebRTC minutes and 50 GB egress, but this is **unverified**. — [apicostcalc.com](https://apicostcalc.com/livekit.html)
- **mediasoup** (SFU library) is v3.34.1, ISC license, published 2026-12-07 (npm query). — [npm: mediasoup](https://www.npmjs.com/package/mediasoup)

**Option 3: in-browser decks with local or free audio**
- Open-source browser DJ projects on GitHub (descriptions from repo blurbs; code and licenses not audited except where noted):
  - Pandiyarajk/dj: two decks, BPM sync, EQ, equal-power crossfader, hot cues, loops, Web Audio and AudioWorklet. — [GitHub](https://github.com/Pandiyarajk/dj)
  - markets/dj23: auto BPM and key detection, jog wheel, 4 hot cues per deck. — [GitHub](https://github.com/markets/dj23)
  - claregartz/dj-mixer: React and TypeScript, beatmatching, EQ, filters, loops, recording. — [GitHub](https://github.com/claregartz/dj-mixer)
  - shizukutanaka/Acro-DJ-Mixer: dependency-free single-file vanilla JS mixer. — [GitHub](https://github.com/shizukutanaka/Acro-DJ-Mixer)
  - martinsolent/crossfade_dj_app: single HTML file, jog wheels, loops, beat FX. — [GitHub](https://github.com/martinsolent/crossfade_dj_app)
  - kyancloud02/crossfade: two-deck with Demucs in-browser stem splitting. — [GitHub](https://github.com/kyancloud02/crossfade)
  - monteslu/mochamix: Electron, Web Audio, WASM and WebGPU, stem-native, "inspired by Mixxx". — [GitHub](https://github.com/monteslu/mochamix)
  - iooup/mixerx: two-deck mixer, AGPL-3.0-or-later. — [GitHub](https://github.com/iooup/mixerx)
- Library versions and licenses (npm registry, queried 2026-12-12):
  - `web-audio-beat-detector` 8.2.39, MIT, updated 2026-08-26. — [npm](https://www.npmjs.com/package/web-audio-beat-detector)
  - `realtime-bpm-analyzer` 6.3.1, Apache-2.0, updated 2026-11-27. — [npm](https://www.npmjs.com/package/realtime-bpm-analyzer)
  - `essentia.js` 0.1.3, **AGPL-3.0**, last npm update 2022-05-01 (stale on npm). — [npm](https://www.npmjs.com/package/essentia.js)
  - `soundtouchjs` 0.3.0, LGPL-2.1, updated 2026-02-04. `@soundtouchjs/audio-worklet` 2.1.1, MPL-2.0, updated 2026-08-03. — [npm: soundtouchjs](https://www.npmjs.com/package/soundtouchjs); [npm: @soundtouchjs/audio-worklet](https://www.npmjs.com/package/@soundtouchjs/audio-worklet)
  - `rubberband-wasm` 3.3.0, **GPLv2**, updated 2024-12-23. `@echogarden/rubberband-wasm` 0.2.0, GPL-2.0-only. — [npm: rubberband-wasm](https://www.npmjs.com/package/rubberband-wasm); [npm: @echogarden/rubberband-wasm](https://www.npmjs.com/package/@echogarden/rubberband-wasm)
  - `tone` (Tone.js) 15.1.22, MIT, updated 2026-12-05. `wavesurfer.js` 8.1.2, BSD-3-Clause, updated 2026-12-09. — [npm: tone](https://www.npmjs.com/package/tone); [npm: wavesurfer.js](https://www.npmjs.com/package/wavesurfer.js)
- **Free-licensed audio sources with raw-audio access:**
  - Audius' official docs say the API is "entirely free to use" and expose `GET /tracks/:track_id/stream` with HTTP Range support. API keys are registered at api.audius.co/plans. — [Audius docs: Stream track](https://docs.audius.org/developers/api/stream-track); [Audius docs: REST API guide](https://docs.audius.org/developers/guides/rest-api)
  - The Jamendo API v3.0 needs a `client_id` on every call. Track objects have `audio` (stream) and `audiodownload` URLs, and since February 2021 an `audiodownload_allowed` flag reflects the artist's choice. — [Jamendo API: tracks](https://developer.jamendo.com/v3.0/tracks); [Jamendo API: tracks/file](https://developer.jamendo.com/v3.0/tracks/file); [Jamendo API: authentication](https://developer.jamendo.com/v3.0/authentication)

### Inferences
**Ranking for this app (easy to ambitious):**
1. **"Now playing" card for a live DJ (very easy, but only useful together with option 2).** The server polls Icecast's JSON status endpoint (Icecast 2.4+ provides `status-json.xsl`, not re-verified this session) for the current title Mixxx pushed and shows it in the room UI and history. For rekordbox or Serato users, the DJ can type the track into the app, or a small helper can read the software's history (gap below). A tempting misuse would be to send the metadata so every client plays "the same track" from Spotify or YouTube. This doesn't reproduce the DJ's mix (no transitions, different edits), so it's just the existing queue model with extra steps.
2. **Live broadcast slot in the rotation (moderate):**
   - **2a. Mixxx to self-hosted Icecast (simplest, zero code on the DJ side).** The room switches every client from "embedded player mode" to an `<audio src="https://icecast.example/live">` element while the DJ slot is active. Expect roughly 3–10 s delay and per-listener drift of a few seconds (each client buffers differently), so chat reactions arrive a bit late. That's acceptable for 5–20 friends. Bandwidth: 20 listeners × 128 kbps ≈ 2.6 Mbps of upload from wherever Icecast runs.
   - **Zero-cost Icecast hosting:** run it on the host's home machine or a Raspberry Pi with port forwarding (or behind a free tunnel), or on an always-free cloud VM. Specific free-tier VM terms were **not verified** this session (gap).
   - **2b. WebRTC from the DJ's browser (sub-second, more code).** The DJ opens a "DJ console" page, picks an input with `getUserMedia({audio: {deviceId, echoCancellation:false, noiseSuppression:false, autoGainControl:false, channelCount:2}})` (the DJ controller's USB audio interface, or a loopback device carrying the DJ software's master output), and publishes it. For 5–20 listeners, a single self-hosted LiveKit binary or mediasoup handles the fan-out. Plain peer-to-peer mesh from the DJ's browser to each listener might work for about 5 people but costs the DJ N times the upload, so an SFU is safer. Turning off the voice DSP (echo cancellation, noise suppression, AGC) and requesting stereo at a high Opus bitrate (Opus goes up to 510 kbps per RFC 6716; 128–256 kbps stereo is ample for music) matters for music quality. These are general WebRTC practices, not verified against LiveKit docs this session.
   - **2c. LiveKit Cloud Build plan** avoids self-hosting but is hard-capped and terms can change. Fine for occasional sessions, but don't make it a dependency.
   - **How listeners hear it versus synced tracks:** during a live slot the server state is `{mode: "live", source: "icecast"|"webrtc", startedAt, nowPlaying}` instead of `{trackId, startedAt}`. Clients pause embedded players and attach the live stream. Woots, mehs, and chat still work, while seek and skip are disabled (the mod can "end slot").
3. **In-browser decks (ambitious):** the DJ loads local files (File API) or CORS-enabled free tracks (Audius, Jamendo) into two Web Audio decks with BPM detection (web-audio-beat-detector or realtime-bpm-analyzer, both permissive licenses), time-stretch (SoundTouchJS with LGPL/MPL is the safer license choice; Rubber Band is GPL), EQ (`BiquadFilterNode`), and a crossfader (`GainNode` equal-power curve). Web MIDI maps the controller to these, which is where MIDI gets really fun. The decks' master output (`MediaStreamAudioDestinationNode`) is then **published through option 2b**, so listeners hear the mix live. Alternatively, a "sync-only" variant broadcasts deck actions (load, play at T, tempo, crossfader) so each listener renders the mix locally from the same free-licensed files. That gives perfect audio quality and zero streaming cost, but needs every client to have the files and tight clock sync, and it drifts as the DJ performs (much harder).
   - Note: Web Audio can only analyse or process cross-origin audio if it's served with CORS headers. Otherwise a `MediaElementAudioSourceNode` outputs silence (standard Web Audio behaviour, not re-verified here). Whether Audius and Jamendo stream URLs send `Access-Control-Allow-Origin` is untested, and a tiny proxy on the app server may be needed.
   - Licensing note for code: essentia.js is AGPL, and Rubber Band and some decks (mixerx) are (A)GPL. That's fine for a GPL/AGPL open-source hobby app, but it constrains licensing choices if the app is MIT.

### Gaps
- Didn't verify whether Audius' stream endpoint or Jamendo's audio URLs return CORS headers, or whether Audius requires a key for streaming in 2026.
- Didn't verify zero-cost VM/hosting options for Icecast or LiveKit (e.g., always-free cloud VM egress allowances) as of Dec 2026. The hosting researcher may cover this.
- LiveKit Cloud Build plan WebRTC-minute and bandwidth allowances couldn't be confirmed from livekit.com (blocked). Only third-party figures were found.
- No authoritative 2026 measurements of Icecast vs. WebRTC end-to-end latency for music. The figures above are vendor or operator rules of thumb.
- Did not research rekordbox/Serato native "now playing" outputs (e.g., Serato Live Playlists, rekordbox history export) or open-source now-playing helper tools.
- Virtual audio cable options for routing DJ software output into a browser (BlackHole on macOS, VB-Cable on Windows, PipeWire/JACK on Linux) weren't verified for 2026 status or licenses.

## 4. Mixxx specifics: license, controller mapping system, broadcasting, releases, integration hooks

### Takeaway
Mixxx is the obvious open-source anchor for "bring your own deck". It's GPL, its controller mappings are XML plus JavaScript (ES7 via QJSEngine since 2.4), it supports MIDI and HID controllers, and it broadcasts natively to Icecast or Shoutcast with artist/title metadata. As of 2026-12-12 the **latest stable release is 2.5.6 (March 2026)**. 2.6.0, whose headline feature is stem support, is still unreleased (beta since May 2025, release candidate in preparation), and OSC support exists only as an open draft PR. It has no streaming-service integrations, so DJs use local files.

### Cited Findings
- **License:** Mixxx is free and open-source software under the GPL. — [Wikipedia: Mixxx](https://en.wikipedia.org/wiki/Mixxx)
- **Releases (CHANGELOG on main and GitHub Releases):** 2.5.0 on 2024-12-24 (GitHub lists 25 Dec), 2.5.1 on 2025-04-27, 2.5.2 on 2025-06-13, 2.5.3 on 2025-09-02, 2.5.4 on 2025-12-14, 2.5.5 skipped (release-workflow issue), **2.5.6 on 2026-03-25** (GitHub release dated 27 Mar 2026, described as the "5th and last minor release" of 2.5), 2.5.7 "(unreleased)", **2.6.0 "(Unreleased)"**, 2.7.0 "(Unreleased)". — [Mixxx CHANGELOG.md](https://raw.githubusercontent.com/mixxxdj/mixxx/main/CHANGELOG.md); [GitHub: mixxxdj/mixxx releases](https://github.com/mixxxdj/mixxx/releases); [Linux Today: Mixxx 2.5.6](https://www.linuxtoday.com/blog/mixxx-2-5-6-open-source-dj-app-improves-controller-mapping-support-and-effects/)
- **2.6 beta** was announced 2025-05-11, with stem support (separate volume and effects per stem). The download page, with builds dated late October 2026, still labels 2.6 as beta ("not intended for live use") and recommends stable 2.5.6. A PR "bump version to 2.6.0 to build a release candidate" exists. — [Mixxx news: 2.6 beta released](https://mixxx.org/news/2025-05-11-mixxx-2_6_beta-released/); [Mixxx download page](https://mixxx.org/download/index.html) (via search summary); [mixxxdj/mixxx PR #17468](https://github.com/mixxxdj/mixxx/pull/17468)
- **2.6.0 changelog highlights relevant here:** NI STEM file playback (`.stem.mp4`), stem controls, waveforms, and quick effects; a "screen renderer to support controllers with a screen"; "TypeScript mixxx controls definitions"; deprecation of `lodash.mixxx.js` and `script.deepMerge`; and the broadcasting underrun-compensation improvement. 2.5.0 added "Registering MIDI Input Handlers From Javascript". — [Mixxx CHANGELOG.md](https://raw.githubusercontent.com/mixxxdj/mixxx/main/CHANGELOG.md)
- **Controller mapping system:** each mapping is an XML file plus one or more JS files. XML binds MIDI messages to script functions (`<Script-Binding/>`). "Mappings now run within a QJSEngine and can leverage the entire feature-set of ES7" (from 2.4, ES modules excluded). The API includes `engine.getValue/setValue` and `getParameter/setParameter` (0–1 scale), `engine.makeConnection` for callbacks when controls change, `midi.sendShortMsg` for LED feedback, and SysEx input handlers. — [Mixxx wiki: Midi Scripting](https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting)
- **HID** controllers are supported in mappings (e.g., Traktor Kontrol Z1 HID mapping changes in 2.6). — [Mixxx CHANGELOG.md](https://raw.githubusercontent.com/mixxxdj/mixxx/main/CHANGELOG.md)
- **Broadcasting:** Icecast 1/2 and Shoutcast 1 (and 2 with a stream name), MP3 and Ogg Vorbis, artist/title metadata with optional templates. — [Mixxx manual source: Live Broadcasting](https://github.com/mixxxdj/manual/blob/main/source/chapters/livebroadcasting.rst)
- **Integration hooks:**
  - OSC is **not** in any release. PR #14388 (liblo OSC, now-playing push) is an open draft with no milestone. — [PR #14388](https://github.com/mixxxdj/mixxx/pull/14388); [PR #13714 (closed)](https://github.com/mixxxdj/mixxx/pull/13714)
  - MIDI out exists inside mappings (`midi.sendShortMsg`). — [Mixxx wiki: Midi Scripting](https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting)
  - The Icecast metadata push is the only shipped "now playing" export found. — [Mixxx manual source](https://github.com/mixxxdj/manual/blob/main/source/chapters/livebroadcasting.rst)
  - Online manual versions exist for 2.6 and 2.7 at manual.mixxx.org (e.g., the 2.7 controller pages), which shows 2.7 is in active development. — [Mixxx manual 2.7: Traktor MX2](https://manual.mixxx.org/2.7/en/hardware/controllers/native_instruments_traktor_mx2)

### Inferences
- For Phase B, "use Mixxx 2.5.6, Preferences → Live Broadcasting → Icecast 2, MP3 128–192 kbps, mount `/live`" is a zero-code, zero-cost recipe a friend can follow on Windows, macOS, or Linux with any of Mixxx's supported controllers.
- The app should read now-playing from Icecast rather than wait for Mixxx OSC, which may land in 2.7 or later (speculative). If PR #14388 merges, a small OSC-to-WebSocket bridge could give richer data (BPM, deck state) with less latency than Icecast metadata.
- Mixxx's large library of controller mappings (XML/JS with documented note and CC numbers) is a good reference for building default Web MIDI maps for popular controllers in the browser app. Check GPL implications before copying mapping code into a non-GPL app.

### Gaps
- Mixxx's manual page (main branch source) mentions only MP3 and Ogg Vorbis for broadcasting. Whether Opus (or AAC) broadcast encoding is available in 2.5 or 2.6 wasn't confirmed, and older memory suggests Opus may exist, but it's unverified.
- The exact number of officially supported controllers and the current hardware compatibility list weren't fetched (mixxx.org blocked).
- The exact GPL version (GPL-2.0-or-later vs. GPL-3) wasn't confirmed from the repo (GitHub API access was blocked).
- No official 2.6.0 stable release date. As of 2026-12-12 it appears to be still in beta or RC.

## 5. How existing platforms do live DJ sets with friends, and what a hobby app can borrow

### Takeaway
The established pattern everywhere is "DJ software → audio routing → broadcast layer (OBS, Icecast, or WebRTC) → platform". Platforms handle copyright through licensing programs (Twitch DJ Program, Mixcloud Live under Mixcloud Pro). A hobby app can borrow the plumbing (OBS/Mixxx to Icecast, or browser to WebRTC) and the UX ideas (a dedicated "live" mode, catalog restrictions, a separate DJ channel), but not the licenses.

### Cited Findings
- **Twitch DJ Program** (launched 2024): opt-in terms for streaming DJ sets using tracks in Twitch's DJ Music Catalog, backed by major-label deals. The terms cover the whole channel, so Twitch recommends a separate channel for part-time DJs, and co-streaming isn't supported for enrolled channels. A September 2026 update reportedly allowed clips without DJ Catalog music. — [Soundstripe: Twitch DJ Program explained](https://www.soundstripe.com/blogs/twitch-dj-program); [Digital Music News, 2024-08-08](https://www.digitalmusicnews.com/2024/08/08/twitch-dj-celebration-launches-after-inking-major-labels/); [Streams Charts](https://streamscharts.com/news/twitch-dj-program). Twitch and SoundCloud partnered on DJ "SoundCloud Sessions" in June 2026. — [Tubefilter, 2026-06-26](https://www.tubefilter.com/2026/06/26/twitch-soundcloud-partnership-dj-sessions-live/)
- **Mixcloud Live** needs a Mixcloud Pro subscription, and Mixcloud claims blanket licensing for label music (vendor claim). — [Mixcloud blog: Mixcloud vs Twitch (2024-10-29)](https://www.mixcloud.com/blog/2024/10/29/mixcloud-vs-twitch)
- **rekordbox/Serato → OBS → stream:** live DJ software plus a separate broadcast layer such as OBS Studio is the typical workflow, and rekordbox live broadcast "typically relies on routing audio and video through external tools such as OBS." — [ZipDJ: stream your DJ set 2026](https://www.zipdj.com/?p=36377); [DJ.Studio: rights-aware DJ workflow](https://dj.studio/blog/streaming-social-live-broadcast-dj)
- A common radio setup runs a WebRTC "ultra-live" feed for interactive listeners alongside an Icecast feed for reach. — [Shoutcast Net: RTMP vs WebRTC](https://www.shoutcastnet.com/school/rtmp-vs-webrtc-low-latency.php) (vendor)

### Inferences
- **What to borrow:**
  - A distinct "LIVE" state in the rotation (like Twitch's live indicator) that suspends the normal synced-queue player.
  - "Bring your own encoder": accept an Icecast source from Mixxx, OBS (with an Icecast output plugin or a ffmpeg custom output), butt, or any Icecast client, so DJs on rekordbox or Serato route audio through OBS or a loopback device.
  - An optional low-latency WebRTC path for a "go live from the browser" button.
  - A tracklist and now-playing panel, like Mixcloud's tracklists.
- **Discord** (screen share with audio, or Stage channels) is what friend groups already use for ad-hoc DJ sets. The app's advantage is woot/meh and the DJ queue integrated with live audio.

### Gaps
- Didn't research Discord's current (2026) audio bitrate limits for Go Live, Stage, or voice, or how music-friendly its audio processing is.
- Twitch DJ Program economics (revenue split) and 2026 rule details are from secondary sources only. Legal implications are left to the copyright researcher.

## 6. Phased recommendation (A: MIDI remote; B: live broadcast slot; C: in-browser decks)

### Takeaway
Do it in three zero-cost, open-source steps. **Phase A** is Web MIDI as a room remote (WEBMIDI.js, Chromium and Firefox desktop only, progressive enhancement). **Phase B** is a "live DJ slot" where a friend broadcasts from Mixxx to a self-hosted Icecast (simplest), optionally later a browser to self-hosted LiveKit/mediasoup WebRTC path for sub-second latency. **Phase C** is in-browser Web Audio decks on local or free-licensed audio, controlled by MIDI and published to the room through Phase B's pipe. True mixing of Spotify, YouTube, or SoundCloud streams stays impossible in every phase.

### Cited Findings
- Web MIDI support (Chrome 43+, Firefox 108+ desktop, no Safari or iOS) — [MDN browser-compat-data](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/MIDIAccess.json). Permission prompt for all MIDI access since Chrome 124 — [Chrome for Developers](https://developer.chrome.com/blog/web-midi-permission-prompt?hl=en). WEBMIDI.js 3.3.1, Apache-2.0 — [npm](https://www.npmjs.com/package/webmidi)
- Mixxx 2.5.6 stable with Icecast broadcasting — [GitHub releases](https://github.com/mixxxdj/mixxx/releases); [Mixxx manual source](https://github.com/mixxxdj/manual/blob/main/source/chapters/livebroadcasting.rst)
- LiveKit server Apache-2.0 single binary — [GitHub: livekit/livekit](https://github.com/livekit/livekit). mediasoup ISC — [npm](https://www.npmjs.com/package/mediasoup)
- BPM and time-stretch libraries with licenses — npm entries in section 3. Free audio APIs — [Audius docs](https://docs.audius.org/developers/guides/rest-api); [Jamendo API](https://developer.jamendo.com/v3.0/tracks)
- No raw-audio access for Spotify (EME/CDM) — [web.dev EME](https://web.dev/eme-basics); [Spotify Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk)

### Inferences
**Phase A: MIDI as a remote control for the room (days of work)**
- `navigator.requestMIDIAccess({sysex:false})` behind a "Connect controller" button (user gesture, HTTPS), using WEBMIDI.js for parsing.
- Default actions: woot, meh, grab, skip (if DJ or mod), join/leave the waitlist, local volume fader (maps to `setVolume` on the active Spotify, YouTube, or SoundCloud player), and soundboard pads (Web Audio, CC0 samples; optionally a synced "everyone plays sample X at T" event, rate-limited).
- A MIDI-learn UI with mappings saved in localStorage, plus LED feedback via MIDI out.
- Optional "fake crossfade" auto-transition between queue tracks using two players and volume ramps (YouTube and SoundCloud work best; Spotify is limited).
- Hide the feature on Safari and iOS. Note the Firefox add-on prompt in the UI copy.

**Phase B: live broadcast slot in the DJ rotation (a weekend or two)**
- Add a `live` slot type to the rotation. During it, clients pause embedded players and play the live stream. Chat and woots continue, and "now playing" comes from the Icecast metadata Mixxx sends.
- **B1 (recommended first):** self-hosted Icecast 2 (on a home server or Pi with port forwarding or a tunnel, or a free VM) plus Mixxx 2.5.6 Live Broadcasting (MP3 128–192 kbps). Expect 3–10 s latency and a few seconds of drift between listeners. That's acceptable for a radio-style set.
- **B2 (optional):** a "Go live from browser" console page that captures a chosen audio input (controller sound card or loopback device) with voice processing disabled and publishes stereo Opus through a self-hosted LiveKit (or mediasoup) SFU, giving sub-second latency. LiveKit Cloud's free Build tier is a fallback, but it's hard-capped and could change.
- Legal: re-broadcasting copyrighted recordings (including Spotify streams played in rekordbox, Serato, or djay) is the other researcher's topic. Flag it, and consider restricting live slots to friends-only, unrecorded, unlisted rooms.

**Phase C: in-browser decks with local or free-licensed audio (ambitious)**
- Start from a simple open-source Web Audio deck (e.g., Acro-DJ-Mixer or Pandiyarajk/dj; audit licenses first) or build on Tone.js and wavesurfer.js (MIT and BSD).
- BPM: web-audio-beat-detector (MIT) or realtime-bpm-analyzer (Apache-2.0). Time-stretch and key-lock: SoundTouchJS / @soundtouchjs/audio-worklet (LGPL/MPL). Avoid GPL Rubber Band unless the app is GPL.
- Sources: local files via drag and drop, Audius, and Jamendo (check CORS, licenses, and the `audiodownload_allowed` flag). Spotify, YouTube, and SoundCloud tracks can't be loaded into decks.
- Output: route the deck master into a `MediaStreamAudioDestinationNode` and publish through the B2 WebRTC path, so listeners just hear the live stream. MIDI from Phase A drives the decks (jog, pitch, EQ, crossfader), which turns the friend's real controller into a browser DJ setup without installing anything.
- Stretch: "deck-event sync" (send actions, render locally) gives lossless, zero-bandwidth mixes for free-licensed tracks, but it's hard to keep tight and should be treated as an experiment.

### Gaps
- No hands-on test was done of two simultaneous Spotify Web Playback SDK players in one page for volume-crossfading, so feasibility is unverified.
- Zero-cost always-on hosting for Icecast or LiveKit wasn't verified this session.
- Effort estimates above are the researcher's judgement, not sourced.
