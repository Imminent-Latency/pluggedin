# Stack, Offline-first/Local-first Approach, and Zero-cost Serverless Hosting (checked 2026-12-12)

*How this was checked:* All limits below were checked on **2026-12-12**. Direct page fetches to developers.cloudflare.com, supabase.com and developer.spotify.com were blocked in this research session. To still use primary sources, I read the vendors' own documentation source repositories on GitHub at their latest commits: Cloudflare docs commit `20c06b1` (2026-12-11), Supabase (2026-12-11), Fly.io docs (2026-12-11), ngrok docs (2026-12-11), Tauri docs (2026-12-11), Convex backend/docs (2026-12-12), Deno docs (2026-12-10), Ably docs (2026-08-10), InstantDB (2026-11-04), PocketBase (2026-10-26) and cloudflare/partykit (2026-08-03). Links point to the rendered doc pages; the text matches those repos. Everything else comes from web-search results, which are often secondary sources, and is marked as such. Spotify facts come from search snippets of developer.spotify.com pages plus press coverage.

## 1. Serverless realtime hosting free tiers (exact limits as of late 2026)

### Takeaway
Cloudflare Workers + SQLite-backed Durable Objects (DOs) is the only free tier found that gives a true **single authoritative stateful process per room** with WebSockets, built-in SQLite and no sleeping or pausing. With the WebSocket Hibernation API and the 20:1 billing of incoming messages, 20 friends use only a few percent of the daily free limits. Most other options either have no server authority (Supabase, Firebase, Ably, Pusher, Convex), pause or sleep (Supabase after 7 days, Render after 15 minutes), effectively need a card (Fly.io, Deno Deploy, Koyeb), or have shut down or are winding down (hosted PartyKit, InstantDB).

### Cited Findings

**Cloudflare Workers + Durable Objects (Workers Free plan), checked 2026-12-12**
- Durable Objects have been on the Workers Free plan since 2025-04-07, "allowing you to build ... real-time applications like chat or multiplayer games" — [Cloudflare changelog 2025-04-07](https://developers.cloudflare.com/changelog/2025-04-07-durable-objects-free-tier)
- The Free plan can create and use **only SQLite-backed** DOs. Key-value-backed DOs are Paid-only — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) (source: [cloudflare-docs partial](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/partials/durable-objects/durable-objects-pricing.mdx))
- DO compute on Free: **Requests 100,000/day**. This "includes HTTP requests, RPC sessions, WebSocket messages, and alarm invocations". **Duration 13,000 GB-s/day**. (Paid: 1M requests/month + $0.15/M; 400,000 GB-s/month + $12.50/M GB-s) — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- WebSocket billing: "A request is needed to create a WebSocket connection. There is no charge for outgoing WebSocket messages, nor for incoming WebSocket protocol pings... a **20:1 ratio is applied to incoming WebSocket messages**... 100 WebSocket incoming messages would be charged as 5 requests" — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- Duration is billed for the 128 MB allocated to an object, whatever it actually uses. "Calling `accept()` on a WebSocket in an Object will incur duration charges for the entire time the WebSocket is connected. It is recommended to use the WebSocket Hibernation API". Auto-responses through `state.setWebSocketAutoResponse()` add no wall-clock time — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- "Durable Objects that are idle and eligible for hibernation are not billed for duration, even before the runtime has hibernated them" — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- An object can hibernate only if there are no `setTimeout`/`setInterval` callbacks, no unfinished I/O or `waitUntil` promises, no open outbound connections, no use of the standard WebSocket API, and no request still in progress. It hibernates after 10 s idle. A non-hibernatable idle object is evicted after 70–140 s with no requests — [DO lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)
- SQLite storage on Free: **rows read 5 million/day, rows written 100,000/day, 5 GB stored (total)**. Deletes count as rows written, and each `setAlarm()` counts as one row written (Paid: 25 billion reads/month and 50 million writes/month included) — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- SQLite storage billing started around 2026-01-07 for Paid accounts only. "Developers on the Workers Free plan will not be charged" — [Cloudflare changelog 2025-12-12](https://developers.cloudflare.com/changelog/2025-12-12-durable-objects-sqlite-storage-billing)
- DO limits: unlimited number of objects; 100 DO classes per account on Free; 5 GB DO storage per account on Free; 10 GB per object; 32 MiB maximum received WebSocket message; 30 s CPU per request or message (the timer resets on each incoming message) — [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/)
- Conflict: a third-party snippet of a Cloudflare product page showed "SQL Rows Read: 50M/day" for Free, while the official pricing partial says 5 million/day. A search summary of other pages said 1 GB per object on Free, while the official limits page says 10 GB per object and 5 GB per Free account. I trust the docs repo (2026-12-11) — [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/); conflicting: [agentdeals.dev summary](https://agentdeals.dev/vendor/cloudflare-durable-objects)
- Going over any free limit makes further operations of that type fail with an error. Daily limits reset at 00:00 UTC — [DO pricing page via search](https://developers.cloudflare.com/durable-objects/platform/pricing)
- Workers Free: **100,000 requests/day** (reset at midnight UTC; over the limit you get Error 1027, and routes can "fail open" or "fail closed"), 10 ms CPU per HTTP request, 128 MB memory, 50 subrequests per request, 100 Workers per account, 64 MiB Worker size, 5 Cron Triggers — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- "Requests to static assets are free and unlimited" — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Cloudflare now points full-stack apps to **Workers (static assets) rather than Pages**: "Unlike Pages, Workers has a broader set of features available, including Durable Objects...". Using DOs from Pages needs a separate Worker; "Using Durable Objects with Workers is simpler and recommended" — [Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/)
- D1 (Cloudflare's serverless SQLite) on Free: 10 databases, 500 MB each, 5 GB per account. Since **2026-09-01**, Free-plan queries over the daily row read/write limits fail until midnight UTC — [D1 limits](https://developers.cloudflare.com/d1/platform/limits/); [D1 changelog 2026-09-01](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/changelog/d1/2026-09-01-d1-free-tier-limit-enforcement.mdx)

**PartyKit / PartyServer**
- The hosted PartyKit platform (`*.partykit.dev`, `partykit deploy`) **closed on 23 October 2026** and hosted projects were deleted. PartyServer, partysocket and y-partyserver are maintained at cloudflare/partykit, and Workers already deployed to your own Cloudflare account keep running — [PartyKit blog: hosted platform shutting down](https://blog.partykit.io/posts/hosted-platform-shutdown/) (via search summary); [kimdontdoit write-up](https://www.kimdontdoit.com/articles/partykit-is-dead-long-live-partyserver)
- PartyServer is "the core library for building real-time applications with Durable Objects". It extends `DurableObject` with lifecycle hooks (`onStart`, `onConnect`, `onMessage`, `onAlarm`), broadcasting, URL routing (`routePartykitRequest`, pattern `/parties/:server/:name`) and "a unified API for managing hibernated and non-hibernated Durable Objects" (`static options = { hibernate: true }`). Bindings and migrations must be declared by hand in `wrangler.jsonc` — [cloudflare/partykit PartyServer README](https://github.com/cloudflare/partykit/blob/main/packages/partyserver/README.md)
- PartyServer has no separate pricing: you pay Cloudflare directly, and a third-party comparison says its example runs on the Workers Free plan — [Zaira Labs comparison](https://zairalabs.ai/guide/compare/partykit-cloud-vs-partykit-oss/)

**Supabase (Free plan), checked 2026-12-12**
- Free plan: unlimited API requests; 50,000 MAU; 500 MB database (shared CPU, 500 MB RAM); 5 GB egress + 5 GB cached egress; 1 GB file storage; **limit of 2 active projects; "Free projects are paused after 1 week of inactivity"** — [supabase/supabase plans.ts](https://github.com/supabase/supabase/blob/master/packages/shared-data/plans.ts); [Egress quota](https://supabase.com/docs/guides/platform/manage-your-usage/egress)
- Pausing: a project with "low activity over a 7-day period" is paused. "Typically a few user requests to the database each day over the previous week is enough". You get a warning email about a week before. A paused project can be restored for up to 1 year. Paid projects are never paused — [Supabase: Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
- Realtime Free: **200 concurrent connections**, **2 million messages/month**, 100 messages/s, 100 channel joins/s, 256 KB Broadcast payload, 20 Presence messages/s — [Realtime limits](https://supabase.com/docs/guides/realtime/limits); [Realtime messages quota](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages); [peak connections quota](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-peak-connections)
- How messages are counted: "Each broadcast message counts as one message sent plus one message per subscribed client that receives it" (broadcast to 4 listeners = 5 messages). A DB change counts once per listening client — [Manage Realtime Messages usage](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages)

**Firebase (Spark plan)**
- Realtime Database: **100 simultaneous connections**, 1 GB stored, 10 GB/month downloaded. Firestore: 1 GiB stored, **50K reads/day, 20K writes/day, 20K deletes/day**, 10 GiB/month egress. Quotas apply per project — [Firebase pricing](https://firebase.google.com/pricing) (via search snippets; I could not read the page in full)

**Deno Deploy**
- Since 2025-09-26 every organization starts on the Free plan, but "**Organizations can only make use of restricted Free plan limits until they verify their organization by linking a credit card**". Free organizations that go over their requests, bandwidth or CPU/memory allowance "will have their applications paused until the next billing cycle" — [Deno Deploy changelog](https://docs.deno.com/deploy/changelog/)
- An app stays alive while requests or WebSocket traffic continue. The idle shutdown comes after 5 s to 10 min, and instances may be evicted even under traffic, which "can be more noticeable" for WebSockets — [Deno Deploy runtime](https://docs.deno.com/deploy/reference/runtime/)
- The free numbers are only in secondary sources: about 1M requests/month, 1 GiB KV storage, with conflicting egress (20 GB vs 100 GB) and CPU (10 vs 15 CPU-h) figures — [srvrlss.io](https://www.srvrlss.io/provider/deno-deploy/); [freetier.co](https://freetier.co/directory/products/deno-deploy)

**Vercel / Netlify**
- Vercel Functions WebSockets: public beta on 2026-06-22, **GA on 2026-10-20** per a PR citing Vercel's changelog. Connections inherit the function duration limit (about 800 s maximum on Pro/Enterprise per one guide). New connections are not guaranteed to reach the same instance, so shared state must live in an external store such as Redis — [prisma/web PR #8588](https://github.com/prisma/web/pull/8588); [findmilan.ca guide](https://findmilan.ca/blog/vercel-websockets-ga-reconnect-state-limits-guide); [classmethod beta test](https://dev.classmethod.jp/en/articles/vercel-functions-websocket-public-beta-verification/)

**Fly.io / Render / Railway / Koyeb**
- Fly.io **Free plan** (new): every new account starts on it. **$1 of one-time credit with no card, which expires after 7 days**. Without a card, "Fly.io stops each Machine after 5 minutes of continuous runtime". **With a card you get $5 of usage every month**. Limits: 1 member, up to 3 Machines, volumes up to 5 GB, 1 Managed Postgres Developer cluster. Gotcha: if you use up the $5, "your organization moves to Pay As You Go automatically... the whole month's usage is billed at standard rates from the first cent" — [Fly.io Free Plan](https://fly.io/docs/about/free-plan/)
- Fly prices: `shared-cpu-1x` 256 MB at $2.19/month running continuously; 512 MB at $3.69; volume $0.15/GB-month — [Fly.io pricing](https://fly.io/docs/about/pricing/)
- Render free web services spin down after **15 minutes without inbound traffic** ("includes both HTTP requests and WebSocket messages from existing connections"). Spin-up takes up to a minute; 750 free instance hours/month; the filesystem is ephemeral; Render may restart the service at any time — [Render: Deploy for Free](https://render.com/docs/free)
- Railway and Koyeb: secondary sources conflict. Railway is reported as "$1/month after 30-day trial", or a revived $5 plan, or no free tier. Koyeb is reported as having had "no free plan for new users since February 2026", or one free service with a card required — [dev.to comparison](https://dev.to/abhijais1/railway-render-and-flyio-free-tiers-compared-what-you-get-in-2026-29bf); [snapdeploy State of Free Hosting](https://snapdeploy.dev/state-of-free-hosting)

**Convex / InstantDB / Liveblocks / Ably / Pusher**
- Convex Free: **1,000,000 function calls/month** ("Explicit client calls, scheduled executions, **subscription updates**, and file accesses count as function calls"), 0.5 GB database storage, 1 GB/month database I/O, 1 GB file storage, 1 GB/month file egress, 20 GB-hours action compute. On Free, writes over the limits "may fail" — [Convex limits](https://docs.convex.dev/production/state/limits)
- The self-hostable Convex backend uses the **FSL-1.1-Apache-2.0** licence, a source-available licence that turns into Apache 2.0 later — [convex-backend LICENSE](https://github.com/get-convex/convex-backend/blob/main/LICENSE.md)
- InstantDB: the official pricing page still shows a $0 plan (1 GB, "never paused"), but the site's own code now shows a banner: "**Instant is sunsetting.** Services will continue until **August 31st, 2027**", linked to an essay called "instant_team_joins_openai". Sunset stages include `signups-closed`, `read-only` and `disabled` — [instantdb/instant SunsetBanner.tsx](https://github.com/instantdb/instant/blob/main/client/www/components/SunsetBanner.tsx); [Instant pricing](https://www.instantdb.com/pricing); [buildstacktools (signups closed)](https://buildstacktools.com/pricing/instantdb.html)
- Ably Free package: **6,000,000 messages/month, 200 concurrent connections, 200 concurrent channels, 500 messages/s**, no credit card, no time limit — [Ably Free package](https://ably.com/docs/platform/pricing/free)
- Pusher Sandbox: free, **200,000 messages/day, 100 concurrent connections**. Pusher may disable apps that go over the limits (secondary sources) — [budgetforge Pusher pricing 2026](https://www.budgetforge.dev/tools/pusher-pricing-2026); [freetier.co Pusher](https://freetier.co/alternatives/pusher)
- Liveblocks Free (secondary): 500 monthly active rooms, 256 MB realtime storage, unlimited MAU, no card — [freetier.co Liveblocks](https://freetier.co/alternatives/liveblocks)

### Inferences
- **Best fit is Cloudflare DOs.** A room maps to one DO (`idFromName(roomCode)`), which is single-threaded and globally unique, so it is exactly the "one realtime authority per room". SQLite in the same object holds the queue, history and chat. Outgoing broadcasts are free, which suits this kind of app, where one server message fans out to 20 listeners.
- **Design rules for staying free on DOs:** use `ctx.acceptWebSocket()` (hibernation) or PartyServer `hibernate: true`; schedule "track ends at T" with **DO alarms, not `setTimeout`**, because timers block hibernation; answer app-level pings with `setWebSocketAutoResponse` or use protocol pings, which are free; index the SQLite tables, because rows read counts rows scanned.
- Supabase, Firebase, Ably, Pusher, Liveblocks and Convex are message buses or databases, not room processes. The authority would have to be a "host" browser (fragile when the DJ's tab sleeps) or DB triggers or Edge Functions. Supabase also counts each broadcast as 1 + N, and its 7-day pause is a risk for a weekly hobby app.
- Hosted PartyKit is gone (2026-10-23), so "PartyKit" now just means PartyServer on your own Cloudflare account, on the same free limits as above.
- InstantDB should be excluded (sunsetting). Convex works, but every subscription update is a billed call, and the licence is source-available rather than OSI open source.
- Vercel's new WebSockets have no instance affinity and are limited in duration, so they need Redis or similar for room state. That is too complex for "keep it simple".
- Fly.io is the cheapest "real server" fallback (a 256 MB machine at $2.19/month fits inside $5), but it needs a card, and going over $5 bills the whole month. Render is free with no card, but it sleeps and has an ephemeral disk, so it needs an external DB.

### Gaps
- Whether a Cloudflare Workers Free account needs a credit card: no explicit statement found. The docs only say Free users "will not be charged". From general knowledge no card is required, but this was not verified this session.
- Netlify WebSocket support: no 2026 information found.
- Official Deno Deploy free-tier numbers (the pricing page was not readable here), and official Railway, Koyeb and Liveblocks pages: not verified, only secondary sources.
- Whether Firebase Cloud Functions still require the Blaze (card) plan in 2026: not verified.
- Exact Vercel Hobby WebSocket duration limit: not verified.

## 2. Self-hosted / local options (servers, Cloudflare local dev) and tunnels for remote friends

### Takeaway
For Phase 1 the simplest path is to run the **exact Durable Object code locally** with `wrangler dev` or the Cloudflare Vite plugin. Miniflare/workerd runs locally, and SQLite data persists in `.wrangler/state`. It works offline with `--local`. Remote friends can reach it through a **Cloudflare Quick Tunnel**: free, no account, WebSocket-capable, and since October 2026 optionally gated by email one-time PIN. It is built into `wrangler dev` (press `t`). ngrok's free plan gives a **stable** hostname but has a 1 GB/month quota and an interstitial page. Tailscale Funnel gives a stable `*.ts.net` HTTPS URL on the free Personal plan. PocketBase is a strong single-binary alternative, but its realtime uses SSE, which **Quick Tunnels do not support**.

### Cited Findings
- `wrangler dev` and the Cloudflare Vite plugin both use Miniflare, "a simulator that executes your Worker code in a local `workerd` process. `workerd` also powers the hosted Workers platform". Bindings including Durable Objects use local simulations by default — [Workers local development](https://developers.cloudflare.com/workers/local-development/)
- "`wrangler dev --local` [disables] all remote binding connections... Use it when you are offline or not logged in" — [Workers local development](https://developers.cloudflare.com/workers/local-development/)
- Local binding data (KV, D1, Durable Objects...) is stored in `.wrangler/state` by default, or wherever `--persist-to <DIR>` points — [Adding local data](https://developers.cloudflare.com/workers/local-development/local-data/)
- Built-in tunnels: "Run `wrangler dev`, then press `[t]` to start or close the tunnel... a random `*.trycloudflare.com` hostname via a Quick Tunnel, or a stable hostname via a named tunnel". `wrangler dev --tunnel` opens it automatically. Vite plugin: `t + Enter`, or `cloudflare({ tunnel: {...} })` — [Share a local dev server](https://developers.cloudflare.com/workers/local-development/local-dev-tunnels/)
- Caution: "Miniflare is not a hardened sandbox"; do not run untrusted Worker code with it — [cloudflare-docs partial](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/partials/workers/local-development-security.mdx)
- Miniflare v5 (2026-09-08) prepares for a new `cf` CLI. Most Wrangler and Vite users need no action — [Cloudflare changelog 2026-09-08](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/changelog/workers/2026-09-08-miniflare-v5.mdx)
- **Cloudflare Quick Tunnels**: "temporary `trycloudflare.com` URL... You do not need a Cloudflare account or domain". Commands: `cloudflared tunnel --url http://localhost:8080` or `cf tunnels quick-start`. Limitations: no uptime guarantee; **200 in-flight requests** (then 429); **no Server-Sent Events**; "the hostname changes each time"; meant for testing, not production — [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)
- **Protected Quick Tunnels** (2026-10-02, cloudflared 2026.9.2+): `--allowed-mail alice@example.com` (repeatable, comma list, or `'*@example.com'`). Visitors enter a one-time PIN sent by email and need no Cloudflare account. It needs an interactive browser session — [Cloudflare changelog 2026-10-02](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/changelog/tunnel/2026-10-02-protected-quick-tunnels.mdx); [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)
- **ngrok free** (no card, no time limit): **1 GB/month data out, 20,000 HTTP requests/month**, 5,000 TCP connections/month, 4,000 requests/min, up to 3 online endpoints, 3 agents, 1 user. **One automatically assigned dev domain (`*.ngrok-free.app`) that doesn't change when you restart**. Endpoints have no timeout. Hitting the data or request quota returns 403 until the 1st of the next month. Includes 3 "traffic identities" (OAuth/OIDC MAU) per month — [ngrok Free Plan Limits](https://ngrok.com/docs/pricing-limits/free-plan-limits/)
- ngrok free shows a **browser warning interstitial** (ERR_NGROK_6024) before a browser's first request. It "can blank your frontend" if API calls get that page back. Clients you control can send `ngrok-skip-browser-warning` to skip it — [ngrok Browser Warning FAQ](https://ngrok.com/docs/faq/browser-warning/)
- **Tailscale**: the Personal plan is free, **6 users**, unlimited user devices, non-commercial only (secondary sources) — [SSD Nodes](https://www.ssdnodes.com/learn/is-tailscale-free-plan-limits); [costbench](https://costbench.com/software/business-vpn/tailscale/free-plan/). **Funnel** (public HTTPS to a tailnet device) is available on all plans including Personal. It is still in beta, with bandwidth limits you cannot configure and that are not published — [Tailscale Funnel docs](https://tailscale.com/kb/1223/funnel) (via search summary)
- **localhost.run** "forever free": no signup. There is "a maximum number of requests before a Domain name is blocked" plus a speed limit, and you can get a fresh domain by connecting over SSH as a different user — [localhost.run forever free](https://localhost.run/docs/forever-free)
- **PocketBase**: an "open source Go backend" in one binary: embedded SQLite "with realtime subscriptions", files and users management, an admin dashboard UI and a REST-ish API. "Full backward compatibility is not guaranteed before reaching v1.0.0" — [PocketBase README](https://github.com/pocketbase/pocketbase)
- PocketBase realtime is **Server-Sent Events** (`Content-Type: text/event-stream`) — [pocketbase apis/realtime.go](https://github.com/pocketbase/pocketbase/blob/master/apis/realtime.go)
- PocketBase ships OAuth2 providers including **Spotify, Discord and GitHub** (`tools/auth/spotify.go`, `discord.go`, `github.go`) — [pocketbase tools/auth](https://github.com/pocketbase/pocketbase/tree/master/tools/auth)
- Latest PocketBase release v0.40.6 (Oct 2026): "this will be most likely the last release here on GitHub"; future updates will come from a new host — [PocketBase CHANGELOG](https://github.com/pocketbase/pocketbase/blob/master/CHANGELOG.md)
- **Bun** has native WebSocket pub/sub: `ws.subscribe(topic)` and `server.publish(topic, msg)`, plus optional permessage-deflate — [Bun guide: pub-sub WebSocket server](https://github.com/oven-sh/bun/blob/main/docs/guides/websocket/pubsub.mdx); [Bun compression guide](https://github.com/oven-sh/bun/blob/main/docs/guides/websocket/compression.mdx)

### Inferences
- **Phase 1 recommendation:** `vite dev` with the Cloudflare plugin, or `wrangler dev`, on the laptop. Friends on the LAN connect to the laptop. Friends outside use a Quick Tunnel (press `t`), optionally with `--allowed-mail` for privacy. Quick Tunnels give no WebSocket-specific limit; the only limit stated is 200 in-flight requests, and ~20 long-lived WebSockets is far below it. The same DO code then deploys unchanged with `wrangler deploy`.
- Exposing `wrangler dev` to the LAN needs it to listen on a non-loopback address. From memory that is `wrangler dev --ip 0.0.0.0` (Vite: `server.host`), but this was not checked against docs this session. Also, plain `http://<LAN-IP>` is not a secure context, which affects Spotify OAuth, service workers and possibly EME (see sections 3 and 4). A tunnel's HTTPS URL avoids all of this, even for LAN friends.
- ngrok's stable free dev domain is handy as a **fixed Spotify redirect URI** while self-hosting. Its 1 GB/month and 20k requests/month are probably enough for this app (see the estimate in section 7), but the interstitial may confuse friends on first visit.
- Tailscale tailnet sharing hits the 6-user cap. Funnel avoids this (friends need nothing installed) and gives a stable HTTPS hostname, but it is beta with unpublished bandwidth caps.
- PocketBase is the fastest "zero backend code" Phase 1 (auth, DB, admin UI, realtime in one file). But SSE realtime will **not** work through Cloudflare Quick Tunnels, it is pre-1.0, and its distribution is moving off GitHub. Use it with ngrok, Tailscale Funnel, a named Cloudflare Tunnel, or a Fly.io deployment.
- A hand-rolled Node/Bun server (Bun pub/sub, `ws`, uWebSockets.js or Socket.IO) plus SQLite is the most portable option. Keeping room logic in a platform-free `RoomCore` class lets it run both inside a DO and inside a Bun/Node process.

### Gaps
- Exact `wrangler dev` host/IP flag and whether `workerd` can be run standalone as a small production server (its licence and production-readiness were not verified this session).
- Official Tailscale Personal-plan numbers (the pricing page was not readable here) and Funnel bandwidth caps (unpublished).
- Whether Cloudflare named tunnels need a domain you own on Cloudflare (believed yes, which costs money for a domain) was not verified.
- Throughput and benchmark comparisons of uWebSockets.js vs ws vs Socket.IO were not researched (irrelevant at 20 users).

## 3. Spotify OAuth constraints that affect hosting

### Takeaway
Since **27 November 2025** Spotify rejects `localhost` aliases, HTTP redirect URIs other than loopback, and the implicit grant. Use **Authorization Code with PKCE** (no client secret) with redirect URIs that are either loopback IP literals (`http://127.0.0.1:PORT/...`, `http://[::1]:PORT/...`) or **HTTPS**. A LAN address like `http://192.168.1.20` is not valid, so LAN friends need an HTTPS origin (tunnel or hosted). Bigger still: since **February 2026, Development Mode apps are capped at 5 authorized users** and the app owner needs Premium. Each Web Playback SDK listener also needs Premium. So Spotify cannot be the login for ~20 friends on one client ID.

### Cited Findings
- On 2025-02-12 Spotify announced it would deprecate the implicit grant and remove unencrypted HTTP redirect URIs. The new validation was enforced on **new apps from 9 April 2025**, and existing apps had to migrate by November 2025 — [Spotify blog 2025-02-12](https://developer.spotify.com/blog/2025-02-12-increasing-the-security-requirements-for-integrating-with-spotify); [Spotify Redirect URIs doc](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri)
- Reminder of 2025-10-14: Spotify "will remove support for the implicit grant flow, as well as HTTP redirect URIs and localhost aliases"; requests using `http://` or localhost aliases "will fail after **27 November 2025**" — [Spotify blog 2025-10-14](https://developer.spotify.com/blog/2025-10-14-reminder-oauth-migration-27-nov-2025)
- HTTP is allowed only for loopback IP literals (`http://127.0.0.1`, `http://[::1]`). Other HTTP redirects fail with "INVALID_CLIENT: Insecure redirect URI". `localhost` fails as a redirect-URI mismatch. Developers report that switching to `127.0.0.1` fixes it — [Medium: localhost is banned](https://medium.com/@jamesmd333/using-spotifys-web-api-locally-now-that-localhost-is-banned-workaround-123d62f51e3a); [Spotify community thread](https://community.spotify.com/t5/Spotify-for-Developers/INVALID-CLIENT-Insecure-redirect-URI-using-custom-URI/m-p/6940670); [Migrate away from insecure redirect URIs](https://developer.spotify.com/documentation/web-api/tutorials/migration-insecure-redirect-uri)
- "If you need to implement authorization where storing your client secret is not possible, use Authorization code with PKCE instead" — [Spotify: Migrate from Implicit Grant to Auth Code with PKCE](https://developer.spotify.com/documentation/web-api/tutorials/migration-implicit-auth-code)
- **February 2026 Dev Mode changes**: new Development Mode apps got the restrictions on 2026-02-11, and existing apps were migrated on 2026-03-09. The **app owner must have an active Premium subscription** (the app stops working if it lapses). There is a **maximum of 5 authorized users** per app (it was 25), and Premium does not lift it. Extended Quota Mode apps need no migration — [Spotify Feb 2026 migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide); [TechCrunch 2026-02-06](https://techcrunch.com/2026/02/06/spotify-changes-developer-mode-api-to-require-premium-accounts-limits-test-users/)
- Client IDs per developer: one source says the limit went from 1 to 25 in July 2026. Techzine (Feb 2026) says only one Dev Mode Client ID per developer — [Vorp Labs](https://vorplabs.com/agent-tools/spotify-api-changes); [Techzine](https://www.techzine.eu/news/devops/138608/spotify-puts-the-brakes-on-developer-mode-with-stricter-api-rules/) (conflict, unresolved)
- Extended Quota Mode is reportedly open only to registered organizations with at least 250k MAU — [itechguides summary](https://www.itechguides.com/spotify-changes-developer-mode-api-to-require-premium-accounts-and-limit-test-users/)
- In Dev Mode `/search` now returns at most 10 results (default 5), and several endpoints were removed or merged. A third-party tracker says the endpoint changes for existing apps were postponed, which conflicts with the official 9 March date — [GitHub issue lowspot #2](https://github.com/cfiorelli/lowspot/issues/2); [Vorp Labs](https://vorplabs.com/agent-tools/spotify-cli)
- The Web Playback SDK needs **Spotify Premium** (mobile-only Premium types excluded; Premium Lite and Mini reported to fail). It is supported in Chrome, Firefox, Safari and Edge on desktop and mobile. Playback does not start automatically after transfer: the user must interact first (autoplay rules). It must not be used commercially without Spotify's written approval — [Spotify Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk); [community report on Lite/Mini](https://community.spotify.com/t5/Spotify-for-Developers/Web-Playback-SDK-not-working-with-Spotify-Lite-Premium-Mini/m-p/7269882/highlight/true)

### Inferences
- **Laptop host:** register `http://127.0.0.1:<port>/callback`. This works only for the person sitting at that laptop.
- **LAN friends:** their browsers cannot use the host's 127.0.0.1, and `http://<LAN-IP>` is rejected. Options:
  - (a) Use an HTTPS tunnel URL as the app origin and register it. trycloudflare changes hostname on every run, so you would re-edit the Spotify dashboard each time. ngrok's free dev domain or Tailscale Funnel's `*.ts.net` are stable.
  - (b) Once Phase 2 exists, register one fixed HTTPS callback, e.g. `https://<app>.<sub>.workers.dev/callback`, as a static "bounce" page that forwards the `code` to the LAN app, which then exchanges it with its own `code_verifier`. The `redirect_uri` value only needs to match as a string. This is untested; check before relying on it.
  - (c) Self-signed HTTPS on the LAN (browser warnings or installing mkcert on every device: high friction).
- **Phase 2:** a hosted `https://*.workers.dev` origin solves redirect URIs permanently. Spotify apps allow several redirect URIs, so keep both `127.0.0.1` and the hosted URL.
- **The 5-user cap is a product constraint.** At most 5 friends can use Spotify playback per client ID. Workarounds:
  - Each Premium friend registers their own Spotify developer app and pastes their Client ID into the room UI ("bring your own client ID"). PKCE needs no secret, so this is safe to do in the browser. Whether one person can own several Dev Mode client IDs depends on the unresolved 1-vs-25 conflict.
  - Use YouTube or SoundCloud as the default sources that need no login, with Spotify as an optional per-user source.
- **Do not use Spotify login as identity** for the group. Identity should come from room codes and display names (section 6).
- The token exchange and refresh can happen entirely in the browser with PKCE, so the room server never needs Spotify credentials. That keeps the server stateless with respect to Spotify and works the same locally and hosted.

### Gaps
- I could not read the full live text of the Redirect URI doc (direct fetch blocked). Port-matching rules for loopback (whether any port is accepted) were not confirmed.
- Whether authorized Dev Mode users themselves need Premium for the Web API (as opposed to the SDK), and whether the app owner counts toward the 5 users: not confirmed.
- PKCE refresh-token behaviour (rotation and lifetime) in 2026 was not verified.

## 4. Offline-first / local-first meaning here (PWA, local persistence, offline scope, desktop wrappers)

### Takeaway
"Offline-first" for this app realistically means: (1) the **room server runs locally** on the laptop (workerd/Miniflare or a Node/Bun/PocketBase process) with no cloud dependency; (2) the client is an installable PWA that caches its shell and keeps **favorites, history and queue drafts locally** (IndexedDB via Dexie, or SQLite-WASM on OPFS). Actual playback from Spotify, YouTube or SoundCloud, and Spotify OAuth, always need the internet. A desktop wrapper is optional. Tauri is tiny and can run a local room server as a sidecar binary. Electron is big but has Node built in.

### Cited Findings
- SQLite WASM persists through OPFS, which gives synchronous file access (`FileSystemSyncAccessHandle`). Supported in Chromium 108+, Firefox 111+ and Safari 16.4+. The `opfs-sahpool` VFS needs no COOP/COEP headers; the `opfs` VFS is for sharing data across tabs. Don't let an OPFS failure silently fall back to an in-memory database — [OpenReplay: SQLite in the browser with OPFS](https://blog.openreplay.com/sqlite-browser-opfs/); [Chrome blog: SQLite Wasm + OPFS](https://developer.chrome.com/en/blog/sqlite-wasm-in-the-browser-backed-by-the-origin-private-file-system/)
- SQLite's own persistence doc warns about restrictions in incognito and guest browsing modes — [sqlite.org WASM persistence](https://sqlite.org/wasm/doc/trunk/persistence.md)
- For simple key-value state or small caches, "the Wasm binary, worker, and messaging bridge aren't worth it"; plain IndexedDB or localStorage fit better. Relational data favours SQLite on OPFS — [OpenReplay](https://blog.openreplay.com/sqlite-browser-opfs/)
- Older (2024) benchmark: small writes take ~0.17 ms in IndexedDB, ~1.5 ms in OPFS (worker) and ~3.2 ms for SQLite-over-IndexedDB. Indicative only — [RxDB storage comparison](https://rxdb.info/articles/localstorage-indexeddb-cookies-opfs-sqlite-wasm.html)
- Tauri uses the system webview: "a minimal Tauri app can be less than 600KB in size" — [Tauri: What is Tauri](https://v2.tauri.app/start/)
- Tauri **sidecars** embed external binaries "to avoid having users install additional dependencies (e.g., Node.js or Python)" — [Tauri: Embedding External Binaries](https://v2.tauri.app/develop/sidecar/)
- Electron bundles Chromium and Node.js. Benchmarks: hello-world 3.2 MB (Tauri) vs 85 MB (Electron 34); a six-window app 8.6 MB vs 244 MB; idle memory ~42 MB vs ~168 MB. These are vendor/blog benchmarks, so treat them as indicative. Because Tauri's webview differs per OS (WebView2, WKWebView, WebKitGTK), behaviour can differ by platform — [Hopp benchmark (dev.to)](https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4); [tech-insider 2026](https://tech-insider.org/tauri-vs-electron-2026/)
- Local dev data for DOs/D1 persists on disk in `.wrangler/state` — [Adding local data](https://developers.cloudflare.com/workers/local-development/local-data/)

### Inferences
- **Works fully offline (no internet at all):**
  - The local room server (`wrangler dev --local` or PocketBase/Bun), LAN chat and voting, and editing the queue.
  - Browsing local history and favorites.
  - Optionally **local-file playback**, where each listener plays their own copy of a file through `<audio>`. That fits "no restreaming", but every friend needs the same file.
- **Needs the internet:**
  - Spotify, YouTube and SoundCloud playback (the SDK and iframes load from their servers).
  - Spotify OAuth and token refresh.
  - Track metadata and search APIs.
  - Remote friends (via a tunnel).
- PWA install and service workers need a **secure context** (HTTPS or localhost). This is a standard web-platform rule, not re-verified this session. So LAN clients on `http://192.168.x.x` won't get an installable PWA or offline cache. Serve through the tunnel's HTTPS, or wait for Phase 2 hosting.
- Suggested client persistence:
  - Start with **Dexie (IndexedDB)** for favorites, history cache and outbox drafts.
  - Move to **SQLite-WASM with `opfs-sahpool`** only if you need SQL queries client-side.
  - The server-side source of truth stays in DO SQLite or local SQLite.
- A desktop wrapper is optional. A **Tauri** app could bundle a Bun-compiled or PocketBase sidecar to give a "double-click to host a room" experience, but it cannot run Durable Object code without bundling workerd too. Risk: the Spotify Web Playback SDK needs Widevine/EME, which macOS and Linux system webviews (WKWebView, WebKitGTK) may not provide. Electron also needs a Widevine-enabled build. This was not verified this session, so test early or keep playback in a normal browser.
- For the "local-first" label, a CRDT is overkill here: the server is authoritative per room. "Local-first" mainly means "runs on my machine without cloud accounts" plus optimistic local UI.

### Gaps
- TinyBase (a reactive store with persisters and synchronizers, reportedly including a Durable Object synchronizer) and Dexie were not covered by sources this session.
- Whether the Spotify Web Playback SDK works inside Tauri (WKWebView/WebKitGTK/WebView2) or stock Electron in 2026: not verified.
- Tauri and Electron licences (believed MIT/Apache-2.0 and MIT respectively): not verified this session.

## 5. Frontend framework choice (and UI libraries) for a small app on Cloudflare

### Takeaway
Any of these works on Cloudflare Workers. Cloudflare has official guides for **React (Vite SPA + Workers API via the Cloudflare Vite plugin)**, **SvelteKit (`@sveltejs/adapter-cloudflare`)** and **Solid**. For a small realtime SPA, a **Vite SPA (Svelte 5 or React) served as free static assets, with the Worker/DO as the backend** is the simplest. SSR adds nothing here. Svelte and Solid ship far smaller runtimes than React. React has by far the largest ecosystem.

### Cited Findings
- Cloudflare's React guide: scaffold "a full-stack app with a React SPA, Cloudflare Workers API, and the Cloudflare Vite plugin". With `not_found_handling = "single-page-application"`, SPA routes "do not go to the Worker, and are thus free". The Vite plugin "runs your application in the Cloudflare Workers runtime, just like in production, and enables access to local emulations of bindings" — [Cloudflare: React on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/)
- SvelteKit on Workers uses `@sveltejs/adapter-cloudflare` (installed via `sv add` when Wrangler sets up a project) and can use bindings in hooks and endpoints — [Cloudflare: SvelteKit on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/sveltekit/)
- Cloudflare also lists Solid, Astro, React Router, Nuxt, Qwik, Angular and others under Workers framework guides — [Cloudflare: Solid on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/solid/)
- Bundle sizes (secondary blogs, methods vary): minimal Svelte ~2–5 KB gzipped vs React+ReactDOM ~42–45 KB; Solid runtime ~7 KB. Weekly downloads: React ~190M, Svelte ~2.7M, Solid ~1.5M — [tech-insider 2026](https://tech-insider.org/solidjs-vs-react-vs-svelte-2026/); [pkgpulse 2026](https://www.pkgpulse.com/guides/solidjs-vs-svelte-5-vs-react-reactivity-2026)
- Static asset requests on Workers are free and unlimited — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)

### Inferences
- **Recommendation: Vite + Svelte 5 SPA** (small, readable, built-in stores and runes fit realtime state), or **Vite + React** if the developer already knows React. Use the **Cloudflare Vite plugin**, so one `vite dev` serves the SPA and runs the Worker plus Durable Object in local workerd. That gives one command in Phase 1 and `wrangler deploy` in Phase 2.
- Skip SvelteKit/Next SSR. A SPA keeps all page views on free static assets and keeps the Worker request budget for the API and WebSocket upgrades.
- Vanilla TS plus a tiny reactive library is viable, but chat, queue, votes and player components get messy without a component model.
- The shared TypeScript message-protocol types (zod/valibot schemas) can be imported by both the SPA and the DO.

### Gaps
- No primary 2026 survey (State of JS etc.) found. The size numbers come from secondary blogs of mixed quality.
- UI component libraries were not researched with sources this session. Open-source candidates from general knowledge, unverified for 2026 status: shadcn-svelte / Bits UI / Skeleton (Svelte); shadcn/ui, Radix, Mantine (React); Kobalte / Ark UI (Solid); Pico CSS or Tailwind for minimal styling.

## 6. Auth for friends (invite links / room codes vs. OAuth vs. anonymous names)

### Takeaway
Use **room codes / invite links plus anonymous display names**, with no accounts. The room DO issues a signed session token, kept in localStorage, so a returning device is recognised. Spotify login is per-user, **only for playback**: the Dev Mode 5-user cap rules it out as group identity. Add Discord or GitHub OAuth only if you need persistent cross-device identity. For a private self-hosted session, the Quick Tunnel `--allowed-mail` email PIN gives access control with zero code.

### Cited Findings
- Spotify Dev Mode apps allow a maximum of 5 authorized users, and the owner needs Premium (since Feb–Mar 2026) — [Spotify Feb 2026 migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide); [TechCrunch](https://techcrunch.com/2026/02/06/spotify-changes-developer-mode-api-to-require-premium-accounts-limits-test-users/)
- Cloudflare Quick Tunnels can require an email one-time PIN (`--allowed-mail`) without visitors having a Cloudflare account. Access ends when the process stops — [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)
- PocketBase has built-in OAuth2 providers for Spotify, Discord and GitHub, plus users management — [pocketbase tools/auth](https://github.com/pocketbase/pocketbase/tree/master/tools/auth); [PocketBase README](https://github.com/pocketbase/pocketbase)
- Supabase Auth Free includes 50,000 MAU — [Supabase MAU quota](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users)
- ngrok free includes only 3 "traffic identities" (OAuth/OIDC MAU) per month if you use ngrok's edge auth — [ngrok Free Plan Limits](https://ngrok.com/docs/pricing-limits/free-plan-limits/)

### Inferences
- **Suggested model:**
  - Room creator gets an admin secret.
  - Room URL: `/r/<roomCode>`. An invite link can carry a one-time join token.
  - On join, the user picks a display name and the DO returns an HMAC-signed `{userId, name, room, exp}` token. Sign it with a Worker secret; in local dev use a `.dev.vars` secret.
  - DJ, mod and voting rights live in DO state.
  - Favorites are tied to `userId` (per device), with optional "export/import favorites" or a link-device code.
- Discord OAuth (friends groups often already use Discord) or GitHub OAuth can be added later as a Worker route. Those flows likely need a client secret held server-side (a Worker secret), unlike Spotify PKCE. Not verified.
- Avoid ngrok edge OAuth (3 MAU) and Tailscale tailnet sharing (6 users) as the identity layer for 20 people.

### Gaps
- Whether Discord and GitHub OAuth support public-client PKCE without a secret in 2026: not verified.
- Abuse and rate-limit considerations for anonymous rooms were not researched (low risk for a private friends app).

## 7. Recommended stack, migration path, and free-limit estimate for ~20 friends

### Takeaway
**Primary:** Vite SPA (Svelte 5 or React) + Cloudflare Worker + one **Durable Object per room** (plain DO hibernation API or PartyServer) with DO SQLite. Run it locally with `vite dev`/`wrangler dev` (offline-capable, `.wrangler/state` persistence) and share it through a Quick Tunnel. Deploy the identical code with `wrangler deploy` to the Workers Free plan. **Alternative:** a portable Bun/Node WebSocket server + SQLite (or PocketBase), on the laptop with a tunnel, then on Fly.io's Free plan ($5/month with a card) if it needs hosting. Rough math: a peak party day with 20 people for 4 hours is about **3% of DO requests, about 1% of Worker requests, at most ~14% of DO duration (even with no hibernation), and about 5% of SQLite writes** on Cloudflare's free daily limits.

### Cited Findings
- Free daily limits used in the estimate (checked 2026-12-12):
  - DO requests 100,000/day, including WebSocket messages, with incoming messages billed 20:1 and outgoing free.
  - DO duration 13,000 GB-s/day at 128 MB billed per object.
  - Rows read 5M/day, rows written 100,000/day, 5 GB storage.
  - Worker requests 100,000/day; static assets free and unlimited.
  — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/); [Workers limits](https://developers.cloudflare.com/workers/platform/limits/); [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Hibernation conditions (no `setTimeout`/`setInterval`, no standard WebSocket API) and 10 s to hibernate — [DO lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)
- The same code runs locally in workerd via Miniflare, with local DO simulation and on-disk persistence — [Workers local development](https://developers.cloudflare.com/workers/local-development/); [local data](https://developers.cloudflare.com/workers/local-development/local-data/)
- PartyServer = DO + rooms, routing, hibernation helpers, maintained by Cloudflare. Hosted PartyKit closed 2026-10-23 — [PartyServer README](https://github.com/cloudflare/partykit/blob/main/packages/partyserver/README.md); [PartyKit shutdown post](https://blog.partykit.io/posts/hosted-platform-shutdown/)
- Fly.io Free plan: $5/month of usage with a card; 256 MB machine at $2.19/month; going over $5 bills the whole month — [Fly.io Free Plan](https://fly.io/docs/about/free-plan/); [Fly.io pricing](https://fly.io/docs/about/pricing/)
- Supabase counts each broadcast as 1 + N recipients against 2M messages/month — [Supabase Realtime messages](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages)
- Convex counts every subscription update as a function call (1M/month free) — [Convex limits](https://docs.convex.dev/production/state/limits)
- ngrok free: 1 GB/month out, 20,000 HTTP requests/month — [ngrok Free Plan Limits](https://ngrok.com/docs/pricing-limits/free-plan-limits/)

### Inferences

**Primary stack (concrete)**
- Client: Vite + Svelte 5 (or React) SPA, PWA (service worker for the app shell), Dexie for favorites, history cache and drafts. Players: Spotify Web Playback SDK (optional, Premium, BYO client ID), YouTube IFrame API, SoundCloud Widget API. A clock-sync and drift-correction module (covered by the other researcher).
- Server: one Worker (routes `/api/*` and `/parties/room/:code` for the WebSocket upgrade) plus a `Room` Durable Object. Room logic:
  - Hibernatable WebSockets.
  - `ctx.storage.sql` tables: rooms, queue, plays/history, chat, votes, favorites.
  - Alarms for "advance to next track at T".
  - Broadcasts of authoritative state (`{trackId, source, startedAtServerMs, paused}`).
- Optional D1 for a cross-room index (e.g., room directory). It could equally be a single "Lobby" DO, so D1 isn't strictly needed.
- Auth: room codes + display names + signed tokens (section 6). Spotify PKCE happens entirely in the browser.

**Migration path**
1. Laptop: `npm create cloudflare` (React or Svelte template) and add the DO class. Run `vite dev` (or `wrangler dev --local` offline). LAN friends connect directly. Remote friends use a Quick Tunnel (press `t`, optionally `--allowed-mail`), or a stable ngrok dev domain / Tailscale Funnel URL if Spotify redirect stability matters.
2. Hosted: `wrangler deploy` to `<app>.<subdomain>.workers.dev`. Add `https://<app>.<subdomain>.workers.dev/callback` to the Spotify app's redirect URIs. No code changes: the DO class, SQLite schema and client are identical.
3. Portability insurance: keep room rules in a pure `RoomCore` TS module (state + `handle(msg) → {broadcasts, sqlOps}`). Thin adapters for the DO and for Bun/Node mean you can leave Cloudflare by moving to the alternative below.

**Alternative stack**
- Bun (native pub/sub) or Node (`ws`) + SQLite (`bun:sqlite` / better-sqlite3) in one process, serving the same SPA. Run it on the laptop and expose it with ngrok, Tailscale Funnel or a Quick Tunnel; it is WebSocket-based, so Quick Tunnels work.
- Host on **Fly.io Free plan**: one `shared-cpu-1x` 256 MB machine at $2.19 plus a 1 GB volume at $0.15, about $2.34/month, inside the $5 allowance but needing a card. Or Render free: no card, but it sleeps after 15 minutes, takes up to 1 minute to cold-start, and its ephemeral disk means SQLite would be lost, so it needs an external DB.
- **PocketBase** is a variant of this alternative: zero backend code with auth (incl. Spotify, Discord, GitHub), but SSE realtime fails behind Quick Tunnels, it is pre-1.0, and its release hosting is changing.

**Usage estimate (deliberately generous)**

Assumptions:
- 20 friends, each listening ~4–5 h/week, so about 100 listener-hours/week (~430/month).
- Peak day: a 4-hour party with all 20 people in one room.
- Incoming client→server messages per listener-hour, about 500 in total: app pings every 30 s (120), clock-sync/position reports every 15 s (240), chat (30), votes (15), queue edits (10), presence/misc (10–85).
- Broadcast-worthy events: about 70 per listener-hour.

| Metric (Cloudflare Free, per day) | Peak-day usage | Free limit | % used |
|---|---|---|---|
| Incoming WS messages | 20 × 4 h × 500 = 40,000 → **2,000 billed requests** (20:1) | — | — |
| WS connects + API/RPC to DO | ~200 connects + ~1,000 API calls | — | — |
| **DO requests total** | **~3,200** | 100,000 | **~3%** (even billed 1:1 it would be ~42%) |
| **Worker requests** (WS upgrades + `/api`; assets free) | **~1,200** | 100,000 | **~1%** |
| **DO duration, worst case (no hibernation, room in memory all 4 h)** | 0.125 GB × 14,400 s = **1,800 GB-s** | 13,000 GB-s | **~14%** (about 28.9 non-hibernating room-hours/day max) |
| DO duration with hibernation | only active handler time | 13,000 GB-s | ≪ 14% |
| **SQLite rows written** (chat 2,400 + votes 1,200 + queue 800 + history 60) | **~4,500** (indexes add some) | 100,000 | **~5%** |
| SQLite rows read (200 joins × 100-message backlog + queries) | ~25,000–50,000 | 5,000,000 | **<1%** |
| Storage (1 year of chat/history at ~200 B/row) | a few hundred MB at most | 5 GB | small |

Outgoing fan-out is free on DOs. That is about 1,400 broadcast events × 20 recipients ≈ 28,000 messages per room-hour, roughly 4 MB per room-hour at ~150 B each.

How the same traffic looks elsewhere:
- **Supabase**: the lean protocol (70 broadcasts per person-hour × 21 counted per broadcast × 20 people) is about 29,400 messages per room-hour, so 2M/month covers about 68 room-hours/month. If position reports were also broadcast (500 per person-hour), it would be about 210,000 per room-hour, i.e. only about 9.5 room-hours/month. So it is feasible only with a lean protocol, and the 7-day pause still applies.
- **Convex**: about 1,400 state changes × 20 subscribers ≈ 28,000 calls per room-hour, so the 1M calls/month cover about 35 room-hours/month. That is tight.
- **ngrok (Phase 1 tunnel)**: about 21 room-hours/month × ~4 MB ≈ 90 MB, plus SPA loads of roughly 20 friends × 8 visits × ~300 KB ≈ 50 MB. Well under 1 GB/month. HTTP requests are about 20 × 8 × ~30 ≈ 4,800, under 20,000/month. Album art and players load straight from Spotify, YouTube and SoundCloud, not through the tunnel.

**Conclusion**

Cloudflare's free daily limits are 1–2 orders of magnitude above what ~20 friends will use, even with sloppy design. The real constraints for this project are Spotify's (5-user Dev Mode cap, Premium per listener, HTTPS redirect URIs), not hosting.

### Gaps
- The message-rate assumptions are estimates and were not measured. The other researcher's sync design (ping and drift-report frequency) will change the incoming-message count; the 20:1 ratio and free outgoing traffic leave a large margin.
- Cloudflare credit-card requirement for the Free plan is unconfirmed (believed none).
- Not verified: whether D1 or DO row-write counting includes index updates (likely, by analogy with D1); the precise CPU cost per message.
