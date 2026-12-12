import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, coreTitle, scoreCandidate, versionTags } from '../src/match.js';

const T = (name, artists, sec, extra = {}) => ({ id: 'x'.repeat(22), name, artists, durationMs: sec * 1000, ...extra });
const C = (videoId, title, channel, sec, extra = {}) => ({ videoId: videoId.padEnd(11, '_'), title, channel, durationSec: sec, artists: [], ...extra });

test('coreTitle strips noise but keeps meaningful words', () => {
  assert.equal(coreTitle('Bohemian Rhapsody - Remastered 2011'), 'bohemian rhapsody');
  assert.equal(coreTitle('Adele - Hello (Official Music Video)'), 'adele hello');
  assert.equal(coreTitle('Stay (feat. Mikky Ekko)'), 'stay');
  assert.equal(coreTitle('Shape of You (Acoustic)'), 'shape of you acoustic');
  assert.deepEqual([...versionTags('Shape Of You (Slowed + Reverb)')].sort(), ['reverb', 'slowed']);
});

test('clear case: Topic upload with matching length is auto-accepted over the music video', () => {
  const track = T('Hello', ['Adele'], 295);
  const r = classify(track, [
    C('vevo', 'Adele - Hello (Official Music Video)', 'AdeleVEVO', 367),
    C('topic', 'Hello', 'Adele - Topic', 295, { artists: ['Adele'], isSong: true }),
    C('lyrics', 'Adele - Hello (Lyrics)', 'Lyric Nation', 296),
    C('live', 'Adele - Hello (Live at the BBC)', 'BBC Music', 300),
  ]);
  assert.equal(r.status, 'auto');
  assert.equal(r.best.videoId, 'topic______');
});

test('ambiguous case: two Topic uploads of the same song go to review', () => {
  const track = T('Stay', ['Rihanna', 'Mikky Ekko'], 240);
  const r = classify(track, [
    C('a', 'Stay', 'Rihanna - Topic', 241, { artists: ['Rihanna', 'Mikky Ekko'], isSong: true, album: 'Unapologetic' }),
    C('b', 'Stay', 'Rihanna - Topic', 240, { artists: ['Rihanna', 'Mikky Ekko'], isSong: true, album: 'Unapologetic (Deluxe)' }),
  ]);
  assert.equal(r.status, 'review');
  assert.equal(r.candidates.length, 2);
});

test('version trap: only live/acoustic/slowed versions available -> review, never auto', () => {
  const track = T('Shape of You', ['Ed Sheeran'], 233);
  const r = classify(track, [
    C('ac', 'Shape of You (Acoustic)', 'Ed Sheeran - Topic', 223, { artists: ['Ed Sheeran'], isSong: true }),
    C('lv', 'Ed Sheeran - Shape of You (Live)', 'Ed Sheeran', 250),
    C('sr', 'Shape Of You (Slowed + Reverb)', 'chill vibes', 260),
  ]);
  assert.equal(r.status, 'review');
  assert.ok(r.candidates.every((c) => !c.eligible));
});

test('one clear official video with close length is auto-accepted', () => {
  const track = T('Bohemian Rhapsody - Remastered 2011', ['Queen'], 354);
  const r = classify(track, [
    C('q', 'Queen – Bohemian Rhapsody (Official Video Remastered)', 'Queen Official', 359),
    C('k', 'Bohemian Rhapsody - Karaoke Version', 'Sing King', 357),
  ]);
  assert.equal(r.status, 'auto');
  assert.equal(r.best.videoId, 'q__________');
});

test('ISRC hit with a single song result wins immediately', () => {
  const track = T('Midnight City', ['M83'], 244, { isrc: 'FR6V81141061' });
  const r = classify(track, [], { isrcCandidates: [C('isrc', 'Midnight City', 'M83 - Topic', 244, { artists: ['M83'], isSong: true })] });
  assert.equal(r.status, 'auto');
  assert.equal(r.method, 'isrc');
});

test('wrong song with the same title does not auto-match', () => {
  const track = T('Hello', ['Adele'], 295);
  const r = classify(track, [C('lr', 'Lionel Richie - Hello (Official Music Video)', 'LionelRichieVEVO', 327)]);
  assert.notEqual(r.status, 'auto');
});

test('no candidates -> none', () => {
  assert.equal(classify(T('Obscure', ['Nobody'], 100), []).status, 'none');
});

test('scores expose a breakdown for the review UI', () => {
  const s = scoreCandidate(T('Hello', ['Adele'], 295), C('t', 'Hello', 'Adele - Topic', 295, { isSong: true }));
  assert.ok(s.detail.title >= 95 && s.detail.artist >= 95 && s.detail.delta === 0);
});
