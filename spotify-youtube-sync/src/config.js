// Loads settings from .env (if present) and the environment.
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const envFile = process.env.SYNC_ENV_FILE || resolve(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const env = (name, fallback = '') => (process.env[name] ?? '').trim() || fallback;
const num = (name, fallback) => {
  const v = Number(env(name, ''));
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

export function loadConfig() {
  const port = num('PORT', 8888);
  return {
    port,
    host: '127.0.0.1', // loopback only; see README for using it on a remote box over SSH
    baseUrl: `http://127.0.0.1:${port}`,
    dataDir: resolve(ROOT, env('DATA_DIR', 'data')),

    spotify: {
      clientId: env('SPOTIFY_CLIENT_ID'),
      redirectUri: env('SPOTIFY_REDIRECT_URI', `http://127.0.0.1:${port}/callback`),
      scopes: ['playlist-read-private', 'playlist-read-collaborative', 'user-library-read'],
      // Overridable only so the test suite can point at mock servers.
      accountsBase: env('SPOTIFY_ACCOUNTS_BASE', 'https://accounts.spotify.com'),
      apiBase: env('SPOTIFY_API_BASE', 'https://api.spotify.com/v1'),
    },

    youtube: {
      // 'dataapi' = official YouTube Data API (quota-limited)
      // 'ytmusic' = unofficial YouTube Music search via youtubei.js (no quota, against YouTube's ToS)
      searchProvider: env('YT_SEARCH', ''),
      apiKey: env('YOUTUBE_API_KEY'),
      dailySearchCap: num('YT_DAILY_SEARCH_CAP', 90),
      dailyUnitBudget: num('YT_DAILY_UNIT_BUDGET', 9000),
      googleClientId: env('GOOGLE_CLIENT_ID'),
      googleClientSecret: env('GOOGLE_CLIENT_SECRET'),
      googleRedirectUri: env('GOOGLE_REDIRECT_URI', `http://127.0.0.1:${port}/auth/google/callback`),
      playlistPrivacy: env('YT_PLAYLIST_PRIVACY', 'private'),
      apiBase: env('YOUTUBE_API_BASE', 'https://www.googleapis.com/youtube/v3'),
      googleAuthBase: env('GOOGLE_AUTH_BASE', 'https://accounts.google.com/o/oauth2/v2/auth'),
      googleTokenUrl: env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com/token'),
    },
  };
}
