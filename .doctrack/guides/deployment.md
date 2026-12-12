---
type: guide
last_updated: "2026-12-12"
status: active
tags:
  - doctrack/type/guide
  - doctrack/status/active
  - doctrack/audience/human
---
# Deployment Guide

How to run the sync unattended on an always-on Linux machine, such as a Proxmox container. Only the official Spotify route works unattended; playlists sent from the extension need a browser.

## Steps

1. Create a small Debian or Ubuntu container with Node 22. Copy the spotify-youtube-sync folder to `/opt/spotify-youtube-sync`, run `npm install`, and fill in `.env`.
2. Log in once through an SSH tunnel, so the 127.0.0.1 redirect URIs still work:
   ```bash
   ssh -L 8888:127.0.0.1:8888 you@proxmox-container
   cd /opt/spotify-youtube-sync && npm start
   # then open http://127.0.0.1:8888 on your laptop and connect Spotify and YouTube
   ```
3. Install the example systemd units from the deploy folder: copy both to `/etc/systemd/system/`, set `User` and `WorkingDirectory`, then run `systemctl daemon-reload && systemctl enable --now spotify-youtube-sync.timer`. The timer runs `node src/cli.js sync` every 6 hours.
4. Check what needs review with `node src/cli.js status`, and open the UI through the tunnel to pick.

## Notes

- If the Google OAuth app is in Testing mode, its refresh token expires after 7 days; reconnect YouTube through the tunnel.
- Quota pauses are normal; the next run carries on ([[concepts/quota-budgeting|Quota Budgeting]]).

## Related

- [[components/local-web-app/cli|CLI]]
- [[guides/development|Development Guide]]
