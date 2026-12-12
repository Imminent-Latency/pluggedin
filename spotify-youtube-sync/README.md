# Spotify → YouTube sync (proof of concept)

A small app that runs on your own computer. It copies your Spotify playlists one way to YouTube:

1. It reads a playlist from Spotify. There are two ways to do that:
   - **Official:** the Spotify Web API, through a developer app you create yourself.
   - **Unofficial:** a browser extension that uses your normal logged-in open.spotify.com session.
2. It finds a YouTube video for every track. Clear one-to-one matches are accepted automatically. Anything uncertain goes to a **review page**, where you see the candidates, preview them, and pick one. Your picks are remembered, including for the same recording on other playlists.
3. It writes the result to a real YouTube playlist on your account (optional), or exports it as JSON for the future listening lobby.

The app listens on `127.0.0.1` only, so nothing outside your machine can reach it. It never downloads audio.

> **Status:** built and tested against fake Spotify and YouTube servers. It has **not yet been run against the real services**, because it was built in a sandbox without access to them. See [What to test first](#what-to-test-first-with-your-login).

---

## Requirements

- **Node.js 22 or newer** (`node --version`).
- **Official route:** a Spotify account with **Premium**. Since February 2026, Spotify requires the owner of a hobby developer app (now called the "Personal tier") to have Premium.
- **Unofficial route:** Chrome, Edge or Brave, or Firefox 128 or newer.
- **YouTube:** a Google account. This is only needed for the official search option or for writing playlists.

## Quick start

```bash
cd spotify-youtube-sync
npm install          # installs youtubei.js (only used if you pick the unofficial YouTube search)
cp .env.example .env # then fill it in, following steps 1 and 2
npm start            # then open http://127.0.0.1:8888
```

---

## Step 1: Create your Spotify developer app (official route)

1. Go to <https://developer.spotify.com/dashboard> and log in with your Spotify account. Accept the developer terms if asked.
2. Click **Create app** and fill it in:
   - **App name:** anything, e.g. `Playlist to YouTube (personal)`.
   - **App description:** anything.
   - **Redirect URI:** `http://127.0.0.1:8888/callback`. Type it exactly and click **Add**. Spotify rejects `localhost` and has required the `127.0.0.1` form since November 2025.
   - **APIs used:** tick **Web API**.
   - Agree to the terms and **Save**.
3. Open the app, go to **Settings**, and copy the **Client ID** into `.env`:
   ```
   SPOTIFY_CLIENT_ID=your-client-id
   ```
   You don't need the client secret. The app uses the PKCE login flow, which doesn't use one.
4. You're the app's owner, so you're already allowed to use it. Later, friends can be added under **User Management**, but Spotify allows at most 5 people besides you. Each friend running their own copy with their own developer app scales better.

If you change `PORT`, update the redirect URI both in `.env` and in the Spotify dashboard.

## Step 2: YouTube

### 2a. Choose how to search YouTube (required)

Set `YT_SEARCH` in `.env` to one of these:

| | `YT_SEARCH=dataapi` (official) | `YT_SEARCH=ytmusic` (unofficial) |
|---|---|---|
| Setup | Google Cloud API key (below) | none |
| Daily limit | about 100 searches/day by default; the app stops at 90 (`YT_DAILY_SEARCH_CAP`) | none |
| Match quality | good; prefers "Artist - Topic" uploads when present | better; searches YouTube Music "songs" first and tries the track's ISRC, as spotDL does |
| Rules | within YouTube's API terms | uses YouTube Music's internal API, which YouTube's terms don't allow; it can break when YouTube changes things |

Search results are cached for 30 days, so re-running matching is free.

**To get an API key for `dataapi`:**
1. Open <https://console.cloud.google.com/>, create a project (e.g. `playlist-sync`), and select it.
2. Go to **APIs & Services → Library**, search **YouTube Data API v3**, and click **Enable**.
3. Go to **APIs & Services → Credentials → Create credentials → API key**. Under **API restrictions**, restrict the key to YouTube Data API v3.
4. Put it in `.env` as `YOUTUBE_API_KEY=...`.

With about 90 searches a day, a 300-track playlist takes about 4 days to match the first time. Tracks you've already matched or picked don't need new searches.

### 2b. Write real YouTube playlists (optional)

Matching, review and JSON export all work without this.

1. In the same Google Cloud project, open **Google Auth Platform** (older consoles call it **OAuth consent screen**):
   - **Branding / App information:** an app name and your email.
   - **Audience:** user type **External**. Under **Test users**, add your own Google account.
   - **Data access / Scopes:** add `https://www.googleapis.com/auth/youtube`.
2. Go to **Clients → Create client**, set **Application type** to **Desktop app**, and create it.
3. Copy the client ID and secret into `.env`:
   ```
   GOOGLE_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   ```
4. In the app, click **Connect YouTube**.

Quota: adding one video to a playlist costs 50 of your 10,000 daily units, so about 180 additions a day. The app stops at 9,000 units (`YT_DAILY_UNIT_BUDGET`), and the next push continues where it left off. Playlists are created **private** by default (`YT_PLAYLIST_PRIVACY`).

Note: while your Google app is in **Testing** mode, Google expires your saved login after 7 days, so you'll need to click **Connect YouTube** again each week. Switching the app to **In production** without verification should avoid that, at the cost of an "unverified app" warning when you sign in. That needs testing.

## Step 3: Use it (official route)

1. `npm start`, then open <http://127.0.0.1:8888>.
2. Click **Connect Spotify** and log in on Spotify's page. You'll be sent back to the app.
3. Click **Load my playlists**, then **Import** the one you want.
4. Open the playlist and click **Match new tracks**.
5. Open the **Needs review** tab. For each track you can:
   - preview a candidate (▶) and click **Pick this**
   - paste a YouTube link
   - search again with your own words
   - click **No good match**

   All of these are remembered. **Forget my choice** undoes one.
6. Click **Push to YouTube playlist**, or **Export JSON**.

Re-import later to pick up changes. **Push** adds new matches and removes videos it added for tracks you've since removed from Spotify. It leaves alone anything you added to the YouTube playlist yourself. It doesn't reorder the playlist, because each move costs 50 quota units.

## Step 4: Unofficial route (browser extension)

> This reads your playlists through your logged-in Spotify web session, which **Spotify's terms don't allow**. The risk is to your own Spotify account.
>
> To keep that risk small, the extension:
> - is read-only and makes few requests;
> - never reads your cookies;
> - keeps the session token only in the browser's memory;
> - talks only to `api.spotify.com` and to the local app on `127.0.0.1`.
>
> The local app never receives the token.

**Install:**
- **Chrome / Edge / Brave:** go to `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick the `extension/` folder.
- **Firefox 128+:** go to `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and pick `extension/manifest.json`. It's removed when Firefox restarts. Then open the add-on's **Permissions** and allow access to the three sites it lists.

**Use:**
1. Keep `npm start` running.
2. Open <https://open.spotify.com>, logged in, and reload the tab once so the extension sees the session.
3. Click the extension's icon. Both status lines should show ✓.
4. **A. Read playlists with your session:** click **List my playlists**, tick the ones you want, and click **Send selected to the app**.
5. **B. Captured while browsing** is the fallback if A fails, for example if Spotify stops accepting the web player's token on its public API. Open the playlist on open.spotify.com and **scroll to the very end** so every track loads. Then click **Send** next to it in the popup. This only copies what the page already downloaded and makes no extra requests.
6. In the app, the playlist shows up as "web session (unofficial)". Match and review it as in step 3.

Use the extension for playlists the official route can't read. Since Spotify's February 2026 changes, that probably includes playlists you follow but don't own.

---

## How matching works

The scoring is adapted from spotDL's matcher:
- **Title and artist similarity:** after removing noise such as "(Official Video)", "feat." credits and "- Remastered 2011".
- **Length:** the score drops quickly as the YouTube length moves away from Spotify's.
- **Different versions:** live, remix, acoustic, cover, karaoke, slowed and similar are penalised, unless the Spotify title says the same.

A match is **auto-accepted** only if all of these are true:
- it scores at least 82/100;
- its length is within 7 seconds;
- it clearly beats the runner-up. An "Artist - Topic" official audio upload beating a music video counts as clear.

With YouTube Music search, a single "song" result for the track's ISRC is also accepted. Everything else goes to review with up to 5 candidates. The thresholds are at the top of `src/match.js`.

**Remembered picks** are stored by Spotify track ID and by ISRC. If the same recording shows up on another playlist or release, your earlier pick is reused with no new search.

**Your data:**
- `data/state.json`: tracks, matches and picks.
- `data/tokens.json`: your saved Spotify and YouTube logins, readable only by you.

Keep the `data/` folder private, and back it up if you care about your picks.

## Running it on the Proxmox box later

Only the **official route** can run unattended. The extension needs a browser.

1. Make a small Debian/Ubuntu LXC with Node 22. Copy the folder to `/opt/spotify-youtube-sync`, then run `npm install` and fill in `.env`.
2. Do the logins once through an SSH tunnel, so the `127.0.0.1` redirect URIs still work:
   ```bash
   ssh -L 8888:127.0.0.1:8888 you@proxmox-container
   cd /opt/spotify-youtube-sync && npm start
   # now open http://127.0.0.1:8888 on your laptop and connect Spotify / YouTube
   ```
3. Run `node src/cli.js sync` periodically. It re-imports changed playlists, matches new tracks, and pushes to YouTube. Example systemd units are in `deploy/`. Any ambiguous new tracks wait for you in the UI.

`node src/cli.js status` prints what needs review.

## Sharing into the listening lobby (later)

**Export JSON** writes `spotify-youtube-sync/v1`. That's one entry per track with Spotify ID, ISRC, title, artists and duration, plus the chosen YouTube video, or `null`. The lobby can import these files directly.

Friends can each run their own copy with their own logins and share their exported playlists.

## Known limits

- **Not yet run against the real services:** it was built and tested only against fake Spotify and YouTube servers. See the checklist below.
- **What's skipped:** podcast episodes and local files.
- **Order:** the YouTube playlist isn't reordered to follow Spotify order.
- **Liked Songs:** shown as a pseudo-playlist. Whether Spotify's current API still serves it to Personal-tier apps is untested.
- **Unofficial search:** `ytmusic` search may stop working whenever YouTube changes its internal API.

## Tests

```bash
npm test                            # 20 tests: matcher + full app against fake Spotify/YouTube servers
node test/extension-browser.mjs     # optional: loads the extension in Chromium (needs Playwright installed)
```

## What to test first with your login

1. **Spotify login:** click **Connect Spotify**. It should work with redirect URI `http://127.0.0.1:8888/callback` and show your plan as "premium".
2. **Reading playlists:** **Load my playlists**, then **Import** one of your own. Check that the track count matches Spotify. Then try one you follow but don't own, to see whether the Personal tier refuses it.
3. **Liked Songs:** import it through the official route.
4. **YouTube search:** with `dataapi` and your API key, **Match new tracks** on a small playlist. Then try `ytmusic` and compare how many tracks end up in review.
5. **Review:** preview a candidate (▶). The embed should play inside the app, then pick it.
6. **YouTube playlist:** **Connect YouTube**, check the loopback redirect is accepted, then push a small playlist and look at it on YouTube.
7. **Extension, route A:** check that **List my playlists** works with the web player's token. If Spotify returns 401 or 403 here, use route B.
8. **Extension, route B:** open a long playlist, scroll to the end, and **Send**. Check that the track count matches and that no "Recommended" songs got in.
