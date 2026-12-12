# Sync model, protocols, and open-source prior art for a small Plug.dj-style "listen together" app (as of 2026-12-12)

Research method note: GitHub's REST API and `gh` were blocked in this session, so repository activity dates come from each repo's public `commits.atom` feed, fetched 2026-12-12, and from the npm and PyPI registries, queried 2026-12-12. Two third-party doc hosts failed to resolve: www.mintlify.com (auto-generated OpenTogetherTube docs) and mhbxyz.github.io (OpenWatchParty docs). Anything attributed to those sites comes only from search-result snippets and is marked that way.

## 1. Sync model: server-authoritative `startedAt`, clock offset, drift correction, late starts, per-player latency, and achievable accuracy

### Takeaway
The model "the server owns `{trackId, source, startedAt}` and each client seeks to `serverNow - startedAt`" is what the closest prior art already does. üWave broadcasts `playedAt` in server milliseconds and schedules the track change with a server timer. Clock offset can be estimated with NTP-style four-timestamp pings (keep the lowest-RTT sample). Drift correction in mature projects is tolerant, not tight: Syncplay waits until 1.5 s off before slowing down and 4 s before rewinding, and CyTube's default tolerance is 2 s. For embedded third-party players, a realistic target is about ±0.5 s for YouTube and SoundCloud and about ±1 s for Spotify, not ±250 ms.

### Cited Findings
**Prior art uses the same `startedAt` model**
- üWave's booth publishes `advance:complete` with `historyID`, `userID`, `playlistID`, `media`, and `playedAt: next.historyEntry.createdAt.getTime()`. That is the server's database timestamp in ms when the track started, and clients derive their position from it. — [u-wave/core booth.js](https://github.com/u-wave/core/blob/default/src/plugins/booth.js)
- üWave schedules track end on the server with `setTimeout(() => this.#advanceAutomatically(), (entry.end - entry.start) * 1000)`, using each item's trim window rather than raw media duration. After a server restart, `onStart()` recomputes `endTime = createdAt + duration` and advances immediately if that time has passed. — [u-wave/core booth.js](https://github.com/u-wave/core/blob/default/src/plugins/booth.js)

**Clock offset estimation**
- Browsers can't run NTP directly: "NTP requires UDP which is not available in a browser context," so browser clients have to get time from a server over WebSocket or HTTP. — [precise-time-ntp FAQ](https://app.unpkg.com/precise-time-ntp@1.0.6/files/docs/faq.md); a W3C bug also notes that `Date.now()` in the browser isn't NTP-synced. — [W3C bug 27915](https://www.w3.org/Bugs/Public/show_bug.cgi?id=27915)
- Jellyfin's SyncPlay client (jellyfin-web) is a ready-made NTP-style reference:
  - It uses four timestamps per ping. `offset = ((requestReceived - requestSent) + (responseSent - responseReceived)) / 2` and `delay = (responseReceived - requestSent) - (responseSent - requestReceived)`.
  - It keeps the last **8** measurements and uses the one with the **minimum delay** ("Pick measurement with minimum delay").
  - It polls every **1000 ms** for the first **3** pings ("greedy"), then every **60000 ms** ("low profile", to "avoid overloading network"). `forceUpdate()` returns it to greedy mode.
  — [jellyfin-web TimeSync.js](https://github.com/jellyfin/jellyfin-web/blob/master/src/plugins/syncPlay/core/timeSync/TimeSync.js)
- The `timesync` npm library (enmasseio, MIT):
  - Defaults are `repeat: 5` requests per sync, `delay: 1000` ms between requests, `interval: 3600000` ms (hourly) between automatic syncs, and `timeout: 10000` ms.
  - Its algorithm adjusts by half the RTT, sorts samples by latency, takes the median, discards samples about one standard deviation away, and averages the rest.
  - It is transport-agnostic (override `send()` and call `receive()`), so it runs over HTTP, WebSocket, or WebRTC. A `peers` mode makes P2P clients converge on a common time.
  - **The repository has been archived and read-only since July 16, 2025.** — [enmasseio/timesync](https://github.com/enmasseio/timesync). Its latest npm release is 1.0.11, dated 2022-09-05. — [npm registry: timesync](https://registry.npmjs.org/timesync)
- Other small options: clocksy (transport-agnostic client/server) — [guigrpa/clocksy](https://github.com/guigrpa/clocksy); PeerTime (P2P, algorithm derived from timesync) — [rse/peertime](https://github.com/rse/peertime). Their maintenance status was not checked.
- Syncplay smooths its ping with `PING_MOVING_AVERAGE_WEIGHT = 0.85`, and its server sends state every `SERVER_STATE_INTERVAL = 1` s. — [Syncplay constants.py](https://github.com/Syncplay/syncplay/blob/master/syncplay/constants.py)

**Drift correction thresholds in mature projects**
- Syncplay defaults, all in seconds:
  - Slow down: `DEFAULT_SLOWDOWN_KICKIN_THRESHOLD = 1.5` (minimum 1.3), at `SLOWDOWN_RATE = 0.95`, ending when back within `SLOWDOWN_RESET_THRESHOLD = 0.1`.
  - Rewind: `DEFAULT_REWIND_THRESHOLD = 4` (minimum 3).
  - Fast-forward: `DEFAULT_FASTFORWARD_THRESHOLD = 5` (minimum 4), plus `FASTFORWARD_EXTRA_TIME = 0.25` and `FASTFORWARD_BEHIND_THRESHOLD = 1.75`.
  - Seek: `SEEK_THRESHOLD = 1`.
  — [Syncplay constants.py](https://github.com/Syncplay/syncplay/blob/master/syncplay/constants.py)
- Syncplay lets users turn off "slow down on minor desync" and "rewind on major desync". Turning them off can cause desyncs for people on slow computers but avoids problems for people on unstable connections. — [Syncplay client troubleshooting guide](https://syncplay.pl/?p=763)
- CyTube's client defaults are `synch: true` and `sync_accuracy: 2`, i.e. a 2-second tolerance before resyncing. — [calzoneman/sync www/js/data.js](https://github.com/calzoneman/sync/blob/3.0/www/js/data.js)
- OpenWatchParty (search snippet only; page unreachable) reportedly uses a 40 ms deadzone, playback-rate correction between 0.85x and 2.0x, and a hard seek above 2 s of drift. — [OpenWatchParty sync docs (snippet)](https://mhbxyz.github.io/OpenWatchParty/technical/sync)
- A third-party "watch together" doc (search snippet only) reportedly follows Syncplay with a 2.0 s hard-seek threshold and a 0.35 s slowdown trigger. — [StreamVault docs (snippet)](https://www.mintlify.com/SlasshyOverhere/StreamVault/social/watch-together)
- OpenTogetherTube's auto-generated docs (snippet only) say sync events are debounced to 50 ms to batch rapid changes such as dragging the seek bar. — [OTT video sync (snippet)](https://www.mintlify.com/dyc3/opentogethertube/features/video-sync)

**Player-specific latency and quirks**
- **Spotify Web Playback SDK:**
  - It creates a local Spotify Connect device in the browser. It is client-side only, and its seek works only for local playback; Spotify documents no cross-device clock or position sync. — [Spotify Web Playback SDK reference](https://developer.spotify.com/documentation/web-playback-sdk/reference)
  - Developers report that reported progress only updates on seek or toggle, and that position isn't reflected in `/v1/me/player`. — [Spotify community thread](https://community.spotify.com/t5/Spotify-for-Developers/Progress-not-updating-correctly-when-playing-from-the-Web/td-p/5383093)
  - Spotify's own Group Session has drawn user complaints of listeners being "off-beat" between devices. — [Spotify community](https://community.spotify.com/t5/Android/Group-Session-is-off-beat-between-listeners/m-p/5238899/highlight/true)
- **Spotify autoplay and mobile:**
  - When the SDK left beta (Sept 2021), Spotify said mobile browser support had "limitations around autoplay and background play." It added `activateElement()` because mobile requires a user interaction to start playback, plus an `autoplay_failed` event. — [Spotify blog, 2021-09-13](https://developer.spotify.com/blog/2021-09-13-web-playback-sdk-out-of-beta)
  - Developers report that `activateElement()` doesn't reliably satisfy iOS Safari. One workaround is to call `connect()` on the first user interaction. — [Spotify community iOS thread](https://community.spotify.com/t5/Spotify-for-Developers/Web-Playback-SDK-Playing-song-directly-in-browser-issues-IOS/td-p/5538195)
- **YouTube IFrame API:**
  - An `onAutoplayBlocked` event was added in November 2023 to report when the browser blocks autoplay or scripted playback. — [YouTube IFrame API revision history](https://developers.google.com/youtube/iframe_api_revision_history)
  - Muted autoplay is generally allowed; unmuted playback needs a user gesture. — [Elfsight YouTube IFrame API guide (third-party)](https://elfsight.com/guides/youtube-iframe-api/)
- **SoundCloud widget:**
  - It exposes `seekTo(milliseconds)`.
  - `PLAY_PROGRESS` fires periodically during playback, with a `relativePosition` in the range [0,1] (also `loadProgress`).
  - Position in ms is read through an async `getPosition(callback)`, which community examples use after a seek to confirm where it landed.
  — [SoundCloud Widget API docs](https://developers.soundcloud.com/docs/api/html5-widget)

### Inferences
- **Recommended clock algorithm:** Copy Jellyfin's approach. It is about 40 lines and has no dependency.
  - Each ping is `{t0}` → server replies `{t0, t1, t2}` → client records `t3`.
  - Keep the last 8 samples and use the one with the minimum RTT.
  - Ping every 1 s for the first few pings, then every 30–60 s.
  - Re-sync on reconnect and on `visibilitychange`, since laptop sleep and tab throttling break offsets.
  - Don't depend on `timesync`: it's archived.
- **Error bound:** With the minimum-RTT sample, offset error is at most RTT/2 and in practice much smaller. On a LAN (RTT under 5 ms) clock error is negligible. Over the internet through a Durable Object it's typically tens of ms. Either way, error is dominated by the embedded players, not the clock.
- **Correction policy for embedded players.** Embedded players can't use the playback-rate trick reliably: the Spotify SDK has no rate control, and SoundCloud's widget doesn't expose one either (not verified). So use seek-only with hysteresis:
  - Within ±0.5 s: do nothing.
  - 0.5–2 s for over 3 s in a row: one corrective seek to `serverNow - startedAt + seekLatencyEstimate`.
  - More than 2 s: seek immediately.
  - Rate-limit corrective seeks (for example, at most one per 10 s per client) to avoid seek storms.
  - Measure `seekLatencyEstimate` per player type by timing seek → position-confirmed.
  - On YouTube, `setPlaybackRate` exists, so a Syncplay-style 0.95x/1.05x nudge is possible for small drifts.
  - These numbers are a synthesis of the Syncplay, CyTube, and OpenWatchParty thresholds above, not measured results.
- **Late starts:** Treat every player as "will start late." Always compute the target position at the moment the player actually reports PLAYING, never at the moment the server event arrives. Late starts include YouTube pre-roll ads, buffering, and Spotify device activation, i.e. SDK `ready` plus transferring playback to the browser device. Clients then catch up with one seek, and a pre-roll ad makes that client late rather than shifting everyone.
- **Achievable accuracy:** About ±250–500 ms is plausible for YouTube and SoundCloud on desktop after one corrective seek. For Spotify, about ±1 s is a safer promise, because starting and seeking go through Spotify's Connect machinery with unknown, variable latency. For a social "we're hearing the same song" experience, ±1 s is fine, and Syncplay doesn't even start correcting until 1.5 s. Tight, beat-matched sync isn't achievable with third-party embeds.
- **Pause:** Plug.dj-style rooms have no pause (the DJ's track just plays), which removes the hardest sync case. Keep it that way.

### Gaps
- No measured, published numbers were found for Spotify Web Playback SDK start latency, seek latency, or device-activation delay, nor for YouTube `seekTo` or SoundCloud `seekTo` accuracy. These need empirical testing.
- No primary source was found on how YouTube ads behave in embedded players (whether pre-roll and mid-roll ads appear in IFrame embeds and how `getCurrentTime` behaves during them).
- OpenTogetherTube's actual client drift thresholds weren't verified (docs host unreachable; source path not located).
- How the üWave web client estimates server clock offset wasn't verified.

## 2. Transport options: WebSocket authority, Durable Object, WebRTC/P2P, BroadcastChannel, SSE

### Takeaway
For "LAN first, serverless later," the best fit is one authoritative WebSocket room server whose room logic runs either as a Node/Bun process on the laptop or, later, unchanged as a Cloudflare Durable Object via PartyServer. WebRTC P2P (Trystero) removes the app server, but it still needs a signaling relay: public Nostr/MQTT/BitTorrent relays on the internet, or a self-hosted `ws-relay` on a LAN. It also adds NAT/TURN risk and host-election complexity. BroadcastChannel is useful only for syncing tabs on the same device.

### Cited Findings
- **Trystero (MIT):**
  - It describes itself as "instant peer-to-peer multiplayer for the web — no server required." Peers find each other through signaling relays (Nostr, MQTT, BitTorrent, Supabase, Firebase, a self-hosted WebSocket relay `ws-relay`, or custom). App data never touches the relay.
  - SDPs are encrypted with AES-256-GCM, and a room `password` derives the key with PBKDF2-SHA256 (600,000 iterations).
  - Its API offers `makeAction`, `send` (broadcast or targeted), `request`/`requestMany` RPC, and shared `makeState`/`makeUserState`.
  - The default topology is a full mesh. A `scale()` plugin forms a "multi-hop gossip network" for larger rooms, and `maxUsers` caps room size.
  - TURN is covered only in a separate troubleshooting guide; no defaults are given on the main page.
  — [dmotz/trystero](https://github.com/dmotz/trystero)
- Trystero's latest release is 0.27.0, dated 2026-11-11, so it is actively maintained. — [npm registry: trystero](https://registry.npmjs.org/trystero)
- PeerJS's latest release is 1.5.5 (2025-06-07; no release in the 18 months since). simple-peer's latest is 9.11.1 (2022-02-17; stale). — [npm: peerjs](https://registry.npmjs.org/peerjs), [npm: simple-peer](https://registry.npmjs.org/simple-peer)
- **TURN need:** No authoritative recent measurement was found.
  - Commonly cited figures: about 22% of connections needed TURN in 2015–2016 callstats.io data (secondhand) — [webrtcHacks usage stats](https://webrtchacks.com/usage-stats/).
  - Vendors report around 20% relay traffic (anecdotal) — [discuss-webrtc thread](https://groups.google.com/g/discuss-webrtc/c/5d_EJwM6iJM).
  - A developer blog gives a 10–20% range, higher on corporate and mobile CGNAT networks — [dev.to NAT traversal](https://dev.to/alakkadshaw/nat-traversal-how-it-works-4dnc).
- **Durable Object / PartyKit lineage:** The original `partykit` package's latest release is 0.0.115 (2025-05-21), and `y-partykit`'s is 0.0.33 (2025-06-05). Active work has moved to Cloudflare's `partyserver` (0.5.10, 2026-08-03), `y-partyserver` (2.2.0, 2026-04-24), and the reconnecting client `partysocket` (1.3.0, 2026-06-23), all from the `cloudflare/partykit` repo. — [npm: partykit](https://registry.npmjs.org/partykit), [npm: y-partykit](https://registry.npmjs.org/y-partykit), [npm: partyserver](https://registry.npmjs.org/partyserver), [npm: y-partyserver](https://registry.npmjs.org/y-partyserver), [npm: partysocket](https://registry.npmjs.org/partysocket)
- Plain WebSocket servers are actively maintained: `ws` 8.23.2 (2026-12-09) and `socket.io` 4.8.4 (2026-09-25). — [npm: ws](https://registry.npmjs.org/ws), [npm: socket.io](https://registry.npmjs.org/socket.io)
- **BroadcastChannel:** TinyBase's `BroadcastChannelSynchronizer` syncs a MergeableStore between "browser tabs, workers, or contexts" on the same origin using a shared channel name. Its `WsSynchronizer` syncs through a WebSocket server (`createWsServer`). — [TinyBase: using a synchronizer](https://tinybase.org/guides/synchronization/using-a-synchronizer/), [TinyBase BroadcastChannel synchronizer API](https://tinybase.org/api/synchronizer-broadcast-channel/)
- Syncplay, CyTube, üWave, and OpenTogetherTube all use a central server as the authority (see section 5). — [Syncplay](https://github.com/Syncplay/syncplay), [CyTube](https://github.com/calzoneman/sync), [u-wave/core](https://github.com/u-wave/core), [OpenTogetherTube](https://github.com/dyc3/opentogethertube)

### Inferences
- **Recommended:** Write the room as one pure reducer/actor: `handleMessage(state, msg) → {state, broadcasts}` plus a timer. Host it in two places:
  - Phase 1: a Node or Bun `ws` server on the laptop. Friends on the LAN connect to `ws://laptop.local:PORT`, and it works offline without internet, apart from the media embeds themselves.
  - Phase 2: the same code inside a Durable Object (PartyServer), which gives one single-threaded authority per room.
  - This keeps one code path and one protocol. `partysocket` gives the client auto-reconnect against either host.
- **P2P doesn't remove the server on a LAN.** Trystero's default relays are public internet services, so an offline LAN still needs a self-hosted `ws-relay`. At that point a plain WebSocket authority is simpler.
  - P2P also forces solving host election and migration, and the timer authority, across 5–20 peers in a full mesh (about 190 connections at 20 peers).
  - It's worth it only for "no server at all, internet available." Even then, a TURN-less setup will fail for some fraction of friends on mobile or CGNAT, per the TURN estimates above.
- **SSE:** Workable (server→client stream plus POST for actions), but it splits one logical channel in two and doesn't simplify anything compared with WebSocket. No source was consulted; this is general engineering judgment.
- **BroadcastChannel:** Use it only to stop two tabs of the same user from both playing audio, or to share one WebSocket across tabs. It isn't a network transport.

### Gaps
- No current (2025–2026) measured TURN-relay percentage was found.
- Trystero's current default relay list and its TURN guidance page weren't fetched.
- Durable Object WebSocket hibernation and pricing details are left to the hosting researcher.

## 3. State model: CRDTs (Yjs, Automerge, Loro, TinyBase) vs. an authoritative event log

### Takeaway
For a room of 5–20 people with one live server, a CRDT is overkill. The queue, waitlist, votes, and "now playing" are inherently serialized decisions: whose turn is next, and did the skip threshold pass? A single authority already decides those, and both üWave and Syncplay use simple server state plus broadcast events. CRDTs earn their keep only for offline editing of personal playlists or a server-less P2P mode. Even there, TinyBase MergeableStore or Yjs would cover playlists and chat, not the turn-taking.

### Cited Findings
- üWave keeps the waitlist as "a plain array of user IDs stored in the key-value store under `KEY_WAITLIST`." Booth advances are serialized with an in-process `p-mutex` (10 s abort timeout), with no distributed lock. Every change is broadcast as a full-snapshot event, for example `waitlist:join {userID, waitlist}` and `waitlist:move {..., position, waitlist}`. — [u-wave/core waitlist.js](https://github.com/u-wave/core/blob/default/src/plugins/waitlist.js), [u-wave/core booth.js](https://github.com/u-wave/core/blob/default/src/plugins/booth.js)
- A code comment in üWave's waitlist notes that a lock-event check is "wrong" and that clients may fall out of sync because of it. This is a reminder to send full snapshots or sequence numbers. — [u-wave/core waitlist.js](https://github.com/u-wave/core/blob/default/src/plugins/waitlist.js)
- CRDT and sync library maintenance as of 2026-12-12 (latest npm release date):

  | Library | Latest release | Date |
  |---|---|---|
  | `yjs` | 13.6.33 | 2026-09-23 |
  | `y-websocket` | 3.1.0 | 2026-08-06 |
  | `@y/websocket-server` (server split out of y-websocket in v3) | 0.1.5 | 2026-02-18 |
  | `y-webrtc` | 10.3.0 | 2023-12-28 (stale) |
  | `@automerge/automerge` | 3.5.0 | 2026-09-16 |
  | `@automerge/automerge-repo` (`latest` tag points to an alpha) | 2.6.0-alpha.3 | 2026-08-07 |
  | `loro-crdt` | 1.20.0 | 2026-12-04 |
  | `tinybase` | 10.1.0 | 2026-11-12 |

  All are MIT-licensed. — npm registry: [yjs](https://registry.npmjs.org/yjs), [y-websocket](https://registry.npmjs.org/y-websocket), [@y/websocket-server](https://registry.npmjs.org/@y/websocket-server), [y-webrtc](https://registry.npmjs.org/y-webrtc), [@automerge/automerge](https://registry.npmjs.org/@automerge/automerge), [@automerge/automerge-repo](https://registry.npmjs.org/@automerge/automerge-repo), [loro-crdt](https://registry.npmjs.org/loro-crdt), [tinybase](https://registry.npmjs.org/tinybase)
- TinyBase's sync is built on a `MergeableStore`, with interchangeable synchronizers: WebSocket client/server, BroadcastChannel, and others. — [TinyBase synchronization guide](https://tinybase.org/guides/synchronization/)
- Trystero ships simple shared-state primitives (`makeState`, `makeUserState`) for P2P rooms without a full CRDT. — [dmotz/trystero](https://github.com/dmotz/trystero)

### Inferences
- **Recommended state model:** An authoritative, append-only event log per room, stored server-side, with a monotonically increasing `seq`.
  - Room state: `{seq, nowPlaying:{trackId, source, durationMs, startedAt, djId}, waitlist:[userId], votes:{userId: +1|-1}, chatTail:[...], users:{...}}`.
  - Client messages: `join`, `leave`, `waitlist.join/leave`, `vote`, `chat`, `skip`, `queue.add/reorder` (personal queue).
  - Server events carry `seq`. A client that sees a gap in `seq`, or reconnects, asks for a full snapshot.
  - This is simple, debuggable, and maps one-to-one onto both a Node process and a Durable Object.
- **Where a CRDT helps:**
  - Each DJ's personal queue/playlist, edited offline on the DJ's own device and merged later. A per-user Yjs array, TinyBase MergeableStore, or Loro list fits, and has a single writer most of the time anyway.
  - A pure-P2P mode with no authority, where chat and queues must converge.
- **Where a CRDT doesn't help:** Turn order, skip-vote outcomes, and `startedAt` need a single decider. A CRDT would converge on some value but can't enforce "exactly one DJ plays next."
- **Pick by phase:** TinyBase is attractive if a CRDT is wanted later, because the same store can sync over WebSocket now and BroadcastChannel across tabs. Yjs has the largest ecosystem, but `y-webrtc` hasn't had a release in about 3 years. Automerge and Loro are heavier and more document-oriented.

### Gaps
- No public post-mortem was found from a listen-together app that adopted and then abandoned CRDTs (or the reverse). The "overkill" judgment rests on the prior art's design, not a published comparison.

## 4. Room logic: DJ waitlist and rotation, vote-skip, track-end detection, host migration, reconnect and resume

### Takeaway
üWave's booth and waitlist code is a compact, MIT-licensed blueprint:
- The first user in the waitlist becomes DJ, and the previous DJ is cycled to the back.
- A server `setTimeout` for the track's (trimmed) duration advances the booth.
- The schedule is recomputed from the stored start time after a restart.
- Advances are serialized behind a mutex.

Trust the server timer from the known duration. Treat client "ended" events only as hints, and pad the timer with a small grace period for late starters.

### Cited Findings
- **Next DJ** = `waitlist.at(0)`. If the waitlist is empty and the advance isn't a removal, the current DJ plays again. After a track starts, the previous DJ is cycled to the back via `waitlist.cycle(previous, options)`, unless `remove` is set: an explicit removal, "remove after current play," or cycling disabled. — [u-wave/core booth.js](https://github.com/u-wave/core/blob/default/src/plugins/booth.js)
- `cycle()` does `waitlist.shift()`, and if there is a previous DJ and `!options.remove`, re-adds them at the end. — [u-wave/core waitlist.js](https://github.com/u-wave/core/blob/default/src/plugins/waitlist.js)
- **Joining** requires a non-empty active playlist. Duplicates (including the current DJ) are rejected. If the booth is empty, joining triggers `booth.advance()` immediately. The waitlist can be locked to moderators, and moves and removals are permission-gated. — [u-wave/core waitlist.js](https://github.com/u-wave/core/blob/default/src/plugins/waitlist.js)
- **Skip paths:** the DJ skips themselves (`advance({remove: true})`), "remove after current play" sets a flag read by the next advance, or the automatic timer fires. Votes (`upvotes`, `downvotes`, `favorites`) are aggregated from a feedback table. — [u-wave/core booth.js](https://github.com/u-wave/core/blob/default/src/plugins/booth.js)
- **Track end:** a server timer of `(entry.end - entry.start) * 1000` ms. On restart, it advances immediately if `createdAt + duration` has passed. — [u-wave/core booth.js](https://github.com/u-wave/core/blob/default/src/plugins/booth.js)
- **Comparable features elsewhere:** OpenTogetherTube offers "vote to skip," a "DJ mode," vote mode, and room permissions. — [dyc3/opentogethertube](https://github.com/dyc3/opentogethertube). SyncTube has a "Leader" model: one user controls playback, the leader can be requested, and there are skip-voting hotkeys and options like `requestLeaderOnPause`. — [RblSb/SyncTube](https://github.com/RblSb/SyncTube)
- Syncplay uses "Controlled rooms" (an operator controls playback) and "readiness" states. Syncplay's protocol times out after `PROTOCOL_TIMEOUT = 12.5` s. — [Syncplay constants.py](https://github.com/Syncplay/syncplay/blob/master/syncplay/constants.py)

### Inferences
- **Vote-skip rule (suggested):** Skip when `mehs >= max(2, ceil(0.5 * listenersPresent))`, counting only connected, non-DJ listeners. Recompute when people join or leave. This is typical Plug.dj-style behavior, but no primary source was found for Plug.dj's exact rule.
- **Track-end detection:**
  - The server sets `endAt = startedAt + durationMs + graceMs` (for example, a 1.5–3 s grace) and advances at `endAt`.
  - Duration comes from the source's metadata when the DJ queues the track: YouTube Data API, Spotify track `duration_ms`, or SoundCloud track duration.
  - Accept an early "ended" from the DJ's client only as a hint, or ignore it. Never let a listener's client end the track, because an ad-delayed listener would cut it off for others, or a fast client would skip early.
  - If a source reports `unplayable` (region-blocked or embed-disabled) on the DJ's client, the server can auto-skip.
- **Reconnect and resume:**
  - The client reconnects (for example with `partysocket`), re-runs the clock pings, requests a snapshot (state plus `seq`), and seeks to `serverNow - startedAt`.
  - Keep users in the waitlist for a reconnect grace window (for example, 60–120 s) before removing them, so a Wi-Fi blip doesn't cost a DJ their spot. üWave's restart recovery from stored `createdAt` is the server-side equivalent.
- **Host migration (P2P mode only):**
  - Pick a deterministic leader (for example, the earliest `joinedAt`, with the lowest peer ID as tiebreak) that every peer can compute from the membership list.
  - The leader owns the timer and broadcasts `startedAt` in its own clock, and peers sync their clocks to the leader.
  - On leader loss, the next peer in that order takes over, using the last broadcast `{trackId, startedAt, waitlist}` so playback continues uninterrupted.
  - This is extra complexity that a server authority avoids entirely.

### Gaps
- No primary source for plug.dj's original skip threshold or waitlist rules was found (plug.dj is defunct).
- No source was consulted on üWave's skip-vote plugin (if any) or its reconnection handling.

## 5. Open-source prior art: license, stack, sources, maintenance (as of 2026-12-12), fork vs. build

### Takeaway
- **üWave** is the only actively maintained, MIT-licensed, Plug.dj-style project (DJ waitlist, woot/meh, chat). It is in active development toward a 1.0 (`u-wave-core` 1.0.0-alpha.0, published 2026-11-26), but supports only YouTube and SoundCloud and needs a Node server plus SQLite.
- **OpenTogetherTube** (AGPL-3.0), **CyTube** (MIT), **SyncTube** (MIT), and **Syncplay** (Apache-2.0) are actively maintained watch-together systems. They're worth studying for sync and room logic, but none has a Spotify path.
- **Musiqpad** (last commit 2017) and **Festify** (last commit 2022) are dead. **turntable.fm** relaunched in 2021, but its current status is unverified.
- For a tiny app with Spotify support plus serverless hosting later, building fresh while borrowing üWave's booth/waitlist logic and Jellyfin/Syncplay's sync math is more sensible than forking.

### Cited Findings
**üWave (u-wave/core + u-wave/web)**
- MIT license. Node.js (JS/TS; repo moved to TypeScript 7 in Nov 2026), SQLite storage, 947 commits, 36 stars.
- The bundled executable includes YouTube (needs `YOUTUBE_API_KEY`) and SoundCloud (no key) by default.
- The README warns the API docs are "very incomplete and might change a lot before 1.0.0."
- — [u-wave/core](https://github.com/u-wave/core)
- Latest commits on 2026-12-07 ("deps: bump dprint…"), 2026-11-26 ("Fill in tests for individual playlist item endpoints"; "update to mainline typescript 7"). — [u-wave/core commits feed](https://github.com/u-wave/core/commits.atom)
- npm: `u-wave-core` 1.0.0-alpha.0 (2026-11-26); `u-wave-web` 2.0.0-alpha.42 (2026-11-22). The standalone source plugins weren't republished after 2022 (`u-wave-source-youtube` 2.1.0 on 2022-10-01; `u-wave-source-soundcloud` 2.0.4 on 2022-12-08). — [npm: u-wave-core](https://registry.npmjs.org/u-wave-core), [npm: u-wave-web](https://registry.npmjs.org/u-wave-web), [npm: u-wave-source-youtube](https://registry.npmjs.org/u-wave-source-youtube), [npm: u-wave-source-soundcloud](https://registry.npmjs.org/u-wave-source-soundcloud)
- One AlternativeTo user review calls it "very similar UX" to plug.dj but faster. This is a single, low-weight opinion. — [AlternativeTo: üWave](https://alternativeto.net/software/uwave/about)

**OpenTogetherTube (dyc3/opentogethertube)**
- AGPL-3.0. Vue.js client, Node/TypeScript server, a Rust `crates` folder, Docker/docker-compose, and a deploy guide. 590 stars, 3,603 commits.
- Sources: YouTube, Vimeo, HTTP .mp4, HLS/DASH VOD, and custom manifests. **No Spotify or SoundCloud** mentioned.
- Features include vote-to-skip, a "DJ mode," vote mode, chat, SponsorBlock, and permissions.
- — [dyc3/opentogethertube](https://github.com/dyc3/opentogethertube)
- Latest commits on 2026-12-08 (test migration to Vitest), 2026-11-10 ("show currently playing video"), and 2026-11-04 ("typescript 6"). — [OTT commits feed](https://github.com/dyc3/opentogethertube/commits.atom)

**CyTube (calzoneman/sync)**
- MIT for original code. Node.js server with a JS/HTML client. Hosts like YouTube and Twitch (no full list in the README). Shared playlist plus chat. Started in 2013 as a hobby project; the official instance is cytu.be. 58 open issues, 2 security alerts shown. — [calzoneman/sync](https://github.com/calzoneman/sync)
- The latest commits are dependency bumps on 2026-10-02 (Dependabot merges), which looks like maintenance mode. — [CyTube commits feed](https://github.com/calzoneman/sync/commits.atom)
- Client sync tolerance defaults to 2 s (`sync_accuracy: 2`). — [CyTube data.js](https://github.com/calzoneman/sync/blob/3.0/www/js/data.js)

**SyncTube (RblSb/SyncTube)**
- MIT. Haxe compiled to a Node.js server, with Docker support.
- Sources: YouTube, Twitch, Vimeo, Streamable, VK, PeerTube, raw MP4/M3U8, and iframes (iframes play without sync).
- One channel per instance, a leader model, skip voting, and chat. 401 stars. — [RblSb/SyncTube](https://github.com/RblSb/SyncTube)
- Latest commits on 2026-12-01 ("Validate yt-dlp urls"). — [SyncTube commits feed](https://github.com/RblSb/SyncTube/commits.atom)

**Syncplay**
- Apache-2.0. Python desktop client and server that sync local players (mpv, VLC, MPC-HC, MPC-BE, mplayer2), **not browser embeds**. — [Syncplay/syncplay](https://github.com/Syncplay/syncplay)
- Latest commits on 2026-10-12 (a macOS reconnection fix), 2026-10-06, and 2026-08-28. — [Syncplay commits feed](https://github.com/Syncplay/syncplay/commits.atom)
- Its sync thresholds (`constants.py`) are the best-documented reference values. — [Syncplay constants.py](https://github.com/Syncplay/syncplay/blob/master/syncplay/constants.py)

**Musiqpad (musiqpad/mqp-server)**
- MIT. Node.js "server base for hosting an individual pad," requiring Node "4.0.0 or later." — [musiqpad/mqp-server](https://github.com/musiqpad/mqp-server)
- Last commit 2017-04-20 ("Fixed critical bug (#114)"). **Dead.** — [mqp-server commits feed](https://github.com/musiqpad/mqp-server/commits.atom)

**Festify (Festify/app)**
- LGPLv3. TypeScript with Firebase Realtime Database and Cloud Functions. Spotify only; requires Premium and a paid Firebase project. Guests vote on the queue, so there is no synced multi-listener playback. — [Festify/app](https://github.com/Festify/app)
- Last commit 2022-03-18. **Effectively dead.** — [Festify commits feed](https://github.com/Festify/app/commits.atom)

**Other Spotify party and jukebox repos (status not individually verified)**
- PugetSound handles sync and queueing on the backend while each user has a Spotify player open on some device. — [tomzorz/PugetSound](https://github.com/tomzorz/PugetSound)
- SongUp: a host screen plus guests who join by QR code. — [motz0815/songup](https://github.com/motz0815/songup)
- juke-rs: last push 2022 (per search summary). — [dbr/juke-rs](https://github.com/dbr/juke-rs)
- Auxcord is not open source. — [krausefx.com](https://krausefx.com/blog/launching-auxcord-let-friends-queue-their-music-at-your-party)

**Other Plug.dj clones**
- netjockey describes itself as a from-scratch, self-hostable plug.dj clone with a REST API server (status unverified). — [jas-bar/netjockey-server-node](https://github.com/jas-bar/netjockey-server-node)
- Most other "plugdj" GitHub projects are bots and extensions for the defunct site. — [GitHub topic: plugdj](https://github.com/topics/plugdj)

**Metastream**
- Listed as MIT and self-hostable, syncing media on websites. Maintenance not verified. — [AlternativeTo: Metastream](https://alternativeto.net/software/metastream)

**turntable.fm**
- The original shut down on 2013-12-02 to focus on Turntable Live. — [Wikipedia](https://en.wikipedia.org/wiki/Turntable.fm), [TechCrunch 2013](https://techcrunch.com/2013/11/22/turntable-fm-shutting-down-so-company-can-focus-on-turntable-live-events-platform)
- Relaunched in 2021 under founder Billy Chasen (reported $7.5M round led by a16z), alongside a separate "Turntable.org" effort by ex-employees. — [Engadget](https://www.engadget.com/turntable-fm-return-original-and-mobile-170545446.html), [The Hustle](https://thehustle.co/05282021-turntable-fm-back)
- The relaunch is proprietary, not OSS. No 2025–2026 status source was found.

**Spotify Development Mode constraint (relevant to any Spotify-based fork or build)**
- Since 2026-02-11, new Development Mode client IDs require the app owner to have Premium, allow one client ID per developer, and are capped at **5 users**. From 2026-03-09 these rules apply to existing dev-mode apps too; endpoint changes for existing apps were postponed. — [Spotify developer blog 2026-02-06](https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security), [Spotify Feb 2026 migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide), [TechCrunch 2026-02-06](https://techcrunch.com/2026/02/06/spotify-changes-developer-mode-api-to-require-premium-accounts-limits-test-users/)
- The migration guide says apps that already had more than 5 users are grandfathered. A community moderator says testers don't need Premium, which conflicts in spirit with the Web Playback SDK's Premium requirement for playback; verify. — [Spotify migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide), [Spotify community thread](https://community.spotify.com/t5/Spotify-for-Developers/February-2026-Spotify-for-Developers-update-thread/td-p/7330564)

### Inferences
- **Fork vs. build:**
  - Forking üWave is the fastest path to a working Plug.dj clone with YouTube and SoundCloud on a LAN. It's MIT, has the right domain model, and is actively developed. But it's pre-1.0 with churning APIs, assumes a long-running Node server plus SQLite (not a Durable Object), and has no Spotify source. Adding Spotify means writing a new source plugin plus client player integration.
  - OpenTogetherTube is the most polished, but its AGPL license, video focus, heavier stack (Rust and Node), and lack of Spotify make it a reference, not a base.
  - Recommended: build fresh, small, and serverless-portable. Port üWave's booth/waitlist algorithm (about 300 lines) and Jellyfin's TimeSync (about 40 lines), and take threshold values from Syncplay and CyTube.
- **Spotify user cap:** The 5-user dev-mode cap means Spotify can't be the only source for a 5–20 person room. Treat YouTube and SoundCloud as first-class, and Spotify as optional for up to 5 allowlisted Premium users, unless the hosting/platform researcher finds otherwise.

### Gaps
- Exact license files for SyncTube and üWave were taken from GitHub page metadata, not read in full.
- Metastream, netjockey, PugetSound, SongUp, and "Jukebox" maintenance dates weren't verified (atom feeds not fetched).
- No 2025–2026 source on turntable.fm's current operating status.
- No open-source "Spotify Jam"-style group-listening implementation with multi-listener synced playback via the Web Playback SDK was found.

## 6. Lessons and pitfalls from prior projects: drift, ads, mobile background playback, autoplay

### Takeaway
The recurring problems are:
- Autoplay blocks: every player needs a user gesture, and Spotify's `activateElement` is unreliable on iOS.
- Mobile background playback: Spotify officially acknowledges limits, and iOS backgrounding of embeds is fragile.
- Ad- or buffer-induced late starts.
- Over-eager correction causing seek loops: Syncplay explicitly lets users disable correction on unstable connections.

Design for a "join/tap to listen" gesture, generous tolerance, rate-limited seeks, and desktop-first support.

### Cited Findings
- Spotify's SDK has known mobile "limitations around autoplay and background play." `activateElement()` and the `autoplay_failed` event exist because playback must start from a user interaction. — [Spotify blog 2021-09-13](https://developer.spotify.com/blog/2021-09-13-web-playback-sdk-out-of-beta), [Web Playback SDK reference](https://developer.spotify.com/documentation/web-playback-sdk/reference)
- On iOS Safari, developers found `activateElement()` ineffective. Calling `connect()` on the first interaction worked in Safari and Chrome. Others report playback failing on iOS 15 even with `activateElement`/`togglePlay`. — [Spotify community iOS thread](https://community.spotify.com/t5/Spotify-for-Developers/Web-Playback-SDK-Playing-song-directly-in-browser-issues-IOS/td-p/5538195), [iOS 15 thread](https://community.spotify.com/t5/Spotify-for-Developers/Web-Playback-SDK-not-playing-on-iOS-15/m-p/5427466)
- YouTube added `onAutoplayBlocked` (Nov 2023) to detect blocked autoplay or scripted playback. — [YouTube IFrame API revision history](https://developers.google.com/youtube/iframe_api_revision_history)
- Syncplay's troubleshooting guide: disabling slowdown and rewind avoids problems for users on unstable connections but risks desync for slow computers. That is the core trade-off of aggressive correction. — [Syncplay troubleshooting](https://syncplay.pl/?p=763)
- Syncplay tracks player-specific unreliability, such as `VLC_LATENCY_ERROR_THRESHOLD = 2.0` and `MPV_UNRESPONSIVE_THRESHOLD = 60.0`, plus `DIFFERENT_DURATION_THRESHOLD = 2.5` (it warns when clients' files differ in length by more than 2.5 s). — [Syncplay constants.py](https://github.com/Syncplay/syncplay/blob/master/syncplay/constants.py)
- Spotify's own Group Session is reported "off-beat" between listeners, so even first-party sync isn't sample-accurate. — [Spotify community](https://community.spotify.com/t5/Android/Group-Session-is-off-beat-between-listeners/m-p/5238899/highlight/true)
- SyncTube plays iframe sources "without sync," a pragmatic fallback for sources without a controllable API. — [RblSb/SyncTube](https://github.com/RblSb/SyncTube)
- üWave's code acknowledges a lock-event edge case where "clients may fall out of sync." — [u-wave/core waitlist.js](https://github.com/u-wave/core/blob/default/src/plugins/waitlist.js)
- Abandonment pattern: Musiqpad (last commit 2017) and Festify (last commit 2022) both died after their hosted services or authors moved on. — [mqp-server commits](https://github.com/musiqpad/mqp-server/commits.atom), [Festify commits](https://github.com/Festify/app/commits.atom)

### Inferences
- **UX rules derived from the above:**
  1. Require a "Tap to join audio" button. That gesture unlocks autoplay for YouTube and SoundCloud and is where to call Spotify `connect()`/`activateElement()`.
  2. Show each listener's sync status (in sync / catching up / blocked), with a "Resync" button.
  3. Correct by seeking only past about 0.5–2 s of drift, with a rate limit.
  4. Treat mobile as best-effort: expect playback to stop when the screen locks, especially on iOS.
  5. Re-sync the clock and position on `visibilitychange` and `online` events.
  6. Never let a non-DJ client's events change room state, beyond votes and chat.
- **Mixed-source rooms:** Each track is played via its own source on every client. A listener without a Spotify Premium login (or outside the 5-user dev-mode allowlist) can't hear Spotify tracks, so the UI should show "can't play this source," or the room can restrict DJs to sources everyone can play.

### Gaps
- No primary source on YouTube embed ad frequency, or on whether ads can be avoided in IFrame embeds.
- No source on SoundCloud widget behavior in mobile background tabs, or on SoundCloud widget API changes in 2025–2026.
- No published engineering post from Spotify (Jam), Discord ("Listen Along"), or similar on their sync algorithms was retrieved in this session.
