// Scores YouTube candidates against a Spotify track and decides whether a match is clear
// enough to accept automatically or should go to the review queue.
// Approach adapted from spotDL's matcher (name + artist similarity, version-word penalties,
// duration score 100*e^(-0.1*Δs)), tuned for "pick the right upload of the same recording".

export const THRESHOLDS = {
  autoScore: 82,        // minimum total score to auto-accept
  autoMaxDelta: 7,      // seconds; a bigger length gap goes to review
  margin: 8,            // top must beat the runner-up by this much (unless top is a Topic/"song" upload and runner-up isn't)
  minTitle: 60,
  minArtist: 55,
  maxDelta: 15,         // beyond this a candidate is shown but marked as a poor fit
  isrcMaxDelta: 10,
  reviewCandidates: 5,
};

// Words that mean "a different version of the song".
const VERSION_WORDS = ['live', 'remix', 'acoustic', 'instrumental', 'karaoke', 'cover', 'slowed', 'sped up', 'speed up',
  'reverb', 'nightcore', '8d', 'extended', 'demo', 'mashup', 'reaction', 'tutorial', 'lesson', 'bass boosted', 'loop',
  '1 hour', 'full album', 'piano version', 'unplugged', 'a cappella', 'acapella', 'orchestral'];

// Bracketed segments made only of these words are dropped before comparing titles.
const NOISE = new Set(['official', 'music', 'video', 'audio', 'lyric', 'lyrics', 'visualizer', 'visualiser', 'hd', 'hq', '4k',
  'explicit', 'clean', 'mv', 'clip', 'videoclip', 'oficial', 'remastered', 'remaster', 'digital', 'version', 'high', 'quality',
  'stereo', 'mono', 'single', 'album', 'radio', 'edit', 'original', 'mix', 'with', 'the', 'and', 'in', 'of', 'color', 'coded',
  'animated', 'performance', 'premiere', 'new', 'song', 'track']);

export function fold(s) {
  return String(s ?? '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9Ѐ-ӿ぀-ヿ一-鿿가-힯]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const YEAR = /^(19|20)\d\d$/;

/** Removes "(feat. X)", noise brackets like "(Official Video)", and Spotify " - Remastered 2011"-style suffixes. */
export function coreTitle(title) {
  let t = String(title ?? '');
  t = t.replace(/[([{【][^)\]}】]*[)\]}】]/g, (seg) => {
    const inner = fold(seg);
    if (/^(feat|ft|featuring|with|prod)\b/.test(inner)) return ' ';
    const words = inner.split(' ').filter(Boolean);
    return words.every((w) => NOISE.has(w) || YEAR.test(w)) ? ' ' : seg;
  });
  t = t.replace(/\s(feat\.?|ft\.?|featuring)\s.*$/i, ' ');
  // Spotify-style " - 2011 Remaster" / " - Single Version"
  t = t.replace(/\s[-–—]\s([^-–—]+)$/, (m, suffix) => {
    const words = fold(suffix).split(' ').filter(Boolean);
    return words.length && words.every((w) => NOISE.has(w) || YEAR.test(w)) ? ' ' : m;
  });
  return fold(t);
}

export function versionTags(text) {
  const f = ` ${fold(text)} `;
  return new Set(VERSION_WORDS.filter((w) => f.includes(` ${w} `)));
}

// ---- string similarity (indel ratio + token set ratio, like rapidfuzz) ----
function lcs(a, b) {
  if (!a.length || !b.length) return 0;
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[b.length];
}
export function ratio(a, b) {
  if (!a && !b) return 100;
  return (200 * lcs(a, b)) / (a.length + b.length);
}
export function tokenSortRatio(a, b) {
  const s = (x) => fold(x).split(' ').filter(Boolean).sort().join(' ');
  return ratio(s(a), s(b));
}
export function tokenSetRatio(a, b) {
  const A = new Set(fold(a).split(' ').filter(Boolean));
  const B = new Set(fold(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  const inter = [...A].filter((x) => B.has(x)).sort();
  const dA = [...A].filter((x) => !B.has(x)).sort();
  const dB = [...B].filter((x) => !A.has(x)).sort();
  const t1 = inter.join(' ');
  const t2 = [t1, ...dA].filter(Boolean).join(' ');
  const t3 = [t1, ...dB].filter(Boolean).join(' ');
  if (!t1) return ratio(t2, t3);
  return Math.max(ratio(t1, t2), ratio(t1, t3), ratio(t2, t3));
}
const blend = (a, b) => 0.6 * tokenSetRatio(a, b) + 0.4 * tokenSortRatio(a, b);

function cleanChannel(ch) {
  return fold(ch).replace(/\s*-?\s*topic$/, '').replace(/vevo$/, '').replace(/\b(official|tv|channel)\b/g, '').trim();
}

const containsWords = (hay, needle) => needle && ` ${hay} `.includes(` ${needle} `);

// ---- scoring ----
export function scoreCandidate(track, cand) {
  const srcTitle = coreTitle(track.name);
  const rawCandTitle = cand.title || '';
  const candCore = coreTitle(rawCandTitle);

  // "Artist - Title" video titles: compare against each side too.
  const sides = String(rawCandTitle).split(/\s[-–—|]\s/).map(coreTitle).filter(Boolean);
  const titleScore = Math.max(blend(srcTitle, candCore), ...sides.map((s) => blend(srcTitle, s)));

  const artists = track.artists?.length ? track.artists : [''];
  const primary = fold(artists[0]);
  const candArtistStrings = [
    ...(cand.artists || []).map(fold),
    cleanChannel(cand.channel || ''),
    ...(sides.length > 1 ? [sides[0]] : []),
  ].filter(Boolean);
  const best = (name) => Math.max(0, ...candArtistStrings.map((c) => tokenSetRatio(name, c)));
  let artistScore = best(primary);
  for (const other of artists.slice(1)) artistScore = Math.max(artistScore, 0.9 * best(fold(other)));
  if (containsWords(fold(rawCandTitle), primary)) artistScore = Math.max(artistScore, 95);

  const srcSec = track.durationMs ? track.durationMs / 1000 : null;
  const delta = srcSec != null && cand.durationSec != null ? Math.abs(cand.durationSec - srcSec) : null;
  const durationScore = delta == null ? 40 : 100 * Math.exp(-0.1 * delta);

  const srcTags = versionTags(`${track.name} ${track.album || ''}`);
  const candTags = versionTags(`${rawCandTitle} ${cand.album || ''}`);
  let penalty = 0;
  for (const t of candTags) if (!srcTags.has(t)) penalty += 15;
  for (const t of srcTags) if (!candTags.has(t) && versionTags(track.name).has(t)) penalty += 10;
  penalty = Math.min(penalty, 45);

  let bonus = 0;
  if (cand.isSong) bonus += 6;
  if (/official audio/i.test(rawCandTitle)) bonus += 3;

  const total = Math.max(0, Math.min(100, 0.4 * titleScore + 0.3 * artistScore + 0.3 * durationScore + bonus - penalty));
  const eligible = titleScore >= THRESHOLDS.minTitle && artistScore >= THRESHOLDS.minArtist && penalty === 0 &&
    (delta == null || delta <= THRESHOLDS.maxDelta);

  return {
    ...cand,
    score: Math.round(total * 10) / 10,
    eligible,
    detail: { title: Math.round(titleScore), artist: Math.round(artistScore), duration: Math.round(durationScore), delta: delta == null ? null : Math.round(delta * 10) / 10, penalty, bonus },
  };
}

/**
 * Decides the outcome for one track.
 * @returns {{status:'auto'|'review'|'none', method:string, best:object|null, candidates:object[]}}
 */
export function classify(track, candidates, { isrcCandidates = [] } = {}) {
  // 1) ISRC: YouTube Music returned exactly one "song" for the recording code.
  const isrcSongs = dedupe(isrcCandidates.filter((c) => c.isSong)).map((c) => scoreCandidate(track, c));
  if (isrcSongs.length === 1) {
    const c = isrcSongs[0];
    if ((c.detail.delta == null || c.detail.delta <= THRESHOLDS.isrcMaxDelta) && c.detail.title >= 50) {
      return { status: 'auto', method: 'isrc', best: c, candidates: [c] };
    }
  }

  const scored = dedupe([...isrcCandidates, ...candidates]).map((c) => scoreCandidate(track, c))
    .sort((a, b) => (b.eligible - a.eligible) || (b.score - a.score));
  if (!scored.length) return { status: 'none', method: 'search', best: null, candidates: [] };

  const [top, second] = scored;
  const secondEligible = second && second.eligible ? second : null;
  const clearMargin = !secondEligible || top.score - secondEligible.score >= THRESHOLDS.margin ||
    (top.isSong && !secondEligible.isSong);
  const auto = top.eligible && top.score >= THRESHOLDS.autoScore && clearMargin &&
    (top.detail.delta == null ? false : top.detail.delta <= THRESHOLDS.autoMaxDelta);

  return {
    status: auto ? 'auto' : 'review',
    method: 'search',
    best: auto ? top : null,
    candidates: scored.slice(0, THRESHOLDS.reviewCandidates),
  };
}

function dedupe(list) {
  const seen = new Set();
  return list.filter((c) => c?.videoId && !seen.has(c.videoId) && seen.add(c.videoId));
}

export function buildQuery(track) {
  const artist = track.artists?.[0] || '';
  return `${artist} ${coreTitle(track.name) || track.name}`.trim();
}
