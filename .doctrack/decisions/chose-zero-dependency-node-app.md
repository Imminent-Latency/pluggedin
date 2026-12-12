---
type: decision
status: accepted
date: "2026-12-12"
related_features:
  - sync-engine
  - local-web-app
last_updated: "2026-12-12"
tags:
  - doctrack/type/decision
  - doctrack/status/accepted
  - doctrack/audience/agent
---
# Decision: Chose a Zero-Dependency Node App

## Status

**Accepted**

## Context

The proof of concept had to be free, simple to run on the owner's laptop or a small Proxmox container, and easy for friends to run with their own logins later.

## Decision

Plain Node 22 or newer, as ES modules, using only built-ins: `node:http` for the server, global `fetch`, `node:test` for tests and `process.loadEnvFile` for `.env`. No web framework and no build step; server-rendered HTML with one small script. State in two JSON files ([[components/sync-engine/json-store|JSON Store]]). The only dependency is youtubei.js, and it's optional (needed just for `YT_SEARCH=ytmusic`).

## Alternatives considered

| Alternative | Pros | Cons | Why rejected |
|-------------|------|------|-------------|
| Express or Fastify | Familiar routing | Extra dependencies | Not needed for about 20 routes |
| SQLite | Queries, scales further | A native module or a newer Node API | JSON is enough for a few thousand tracks |
| A React or Svelte UI | Richer UI | Build step and dependencies | Overkill for a local tool |

## Consequences

- `npm install` is near-instant and nothing needs compiling.
- The JSON store loads whole files into memory; the store module notes SQLite as the upgrade path if libraries grow large.
- The research report suggests Vite and Svelte for the real listening app; that's a separate project ([[references/research-report|Research Report]]).
