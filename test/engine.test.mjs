import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../public/engine.js';
import { SONGS, CATEGORIES, askFor } from '../public/songs.js';

const opts = { names: ['A', 'B'], from: 1960, to: 2025, cats: [], target: 10, exact: true, surprise: false };
const game = (o = {}) => E.draw(E.newGame(SONGS, { ...opts, ...o }));
const cards = (g, t, n) => { g.teams[t].cards = Array.from({ length: n }, (_, i) => 1970 + i); return g; };
const decade = (y) => Math.floor(y / 10) * 10;
const none = { namedBy: null, placedBy: null, exact: false };

test('song list: unique, valid entries, enough in every category', () => {
  assert.equal(new Set(SONGS.map((s) => s.yt)).size, SONGS.length);
  const keys = CATEGORIES.map((c) => c[0]);
  for (const s of SONGS) {
    assert.match(s.yt, /^[\w-]{11}$/);
    assert.ok(s.year >= 1940 && s.year <= 2026);
    assert.ok(s.cats.length && s.cats.every((c) => keys.includes(c)), s.title);
  }
  for (const k of keys) assert.ok(SONGS.filter((s) => s.cats.includes(k)).length >= 15, k);
});
test('setup: one chip, one card each, different years within the range', () => {
  for (let i = 0; i < 200; i++) {
    const g = E.newGame(SONGS, { ...opts, from: 1990, to: 1991 });
    assert.deepEqual(g.teams.map((t) => [t.chips, t.cards.length]), [[1, 1], [1, 1]]);
    assert.notEqual(g.teams[0].cards[0], g.teams[1].cards[0]);
    assert.ok(g.teams.every((t) => t.cards[0] >= 1990 && t.cards[0] <= 1991));
  }
});
test('pool respects years and categories', () => {
  const p = E.pool(SONGS, { from: 1980, to: 1999, cats: ['tv'] });
  assert.ok(p.length && p.every((s) => s.cats.includes('tv') && s.year >= 1980 && s.year <= 1999));
});
test('family friendly leaves out adult songs, and every category still works', () => {
  const fam = E.pool(SONGS, { from: 1940, to: 2026, cats: [], family: true });
  assert.ok(fam.every((s) => !s.adult) && fam.length < SONGS.length);
  assert.ok(E.pool(SONGS, { from: 1940, to: 2026, cats: [], family: false }).length === SONGS.filter((s) => !s.cats.includes('christmas') && !['game', 'ad', 'viral', 'quote'].includes(s.cats[0])).length);
  for (const [k] of CATEGORIES) assert.ok(E.pool(SONGS, { from: 1940, to: 2026, cats: [k], family: true }).length >= 8, k);
  const g = E.newGame(SONGS, { ...opts, family: true });
  assert.ok(g.deck.every((yt) => !SONGS.find((s) => s.yt === yt).adult));
});
test('Christmas songs only play when Christmas is picked', () => {
  const has = (cats) => E.pool(SONGS, { from: 1940, to: 2026, cats }).some((s) => s.cats.includes('christmas'));
  assert.deepEqual([has([]), has(['film']), has(['christmas'])], [false, false, true]);
});
test('games, commercials, viral videos and movie lines only play when picked, and ask for one thing', () => {
  const all = E.pool(SONGS, { from: 1940, to: 2026, cats: [] });
  for (const [cat, what] of [['game', 'video game'], ['ad', 'brand'], ['viral', 'video'], ['quote', 'movie']]) {
    const own = E.pool(SONGS, { from: 1940, to: 2026, cats: [cat] }).filter((s) => s.cats[0] === cat);
    assert.ok(own.length > 10, cat);
    for (const s of own) {
      assert.ok(!all.includes(s), s.title);
      assert.deepEqual([askFor(s).only, askFor(s).what, askFor(s).answer], [true, what, s.title]);
    }
  }
  const toons = all.filter((s) => s.cats.includes('cartoon'));
  assert.ok(toons.length > 10 && toons.every((s) => s.cats.includes('tv') && askFor(s).only));
  assert.equal(askFor(toons.find((s) => s.from === 'The Simpsons')).answer, 'The Simpsons');
});
test('songs are spread evenly across the chosen years', () => {
  const by = new Map(SONGS.map((s) => [s.yt, s]));
  const o = { ...opts, from: 1950, to: 2010, family: false };
  const tally = {}; let n = 0;
  for (let i = 0; i < 400; i++) {
    const { deck } = E.newGame(SONGS, o);
    assert.equal(new Set(deck).size, E.pool(SONGS, o).length); // every song once
    for (const yt of deck.slice(0, 24)) { const k = Math.min(5, Math.floor((by.get(yt).year - 1950) / 10)); tally[k] = (tally[k] ?? 0) + 1; n++; }
  }
  for (let k = 0; k < 6; k++) assert.ok(Math.abs(tally[k] / n - 1 / 6) < 0.03, `${1950 + k * 10}s: ${tally[k] / n}`);
  // Two late Beatles songs shouldn't turn up in every game.
  const late = Array.from({ length: 400 }, () => E.newGame(SONGS, { ...opts, from: 1960, to: 2026, cats: ['beatles'] }).deck.slice(0, 20))
    .filter((d) => d.some((yt) => by.get(yt).title === 'Now and Then')).length;
  assert.ok(late < 290, `${late} of 400`);
});
test('decade buttons keep to the chosen decades, evenly', () => {
  const by = new Map(SONGS.map((s) => [s.yt, s]));
  const o = { ...opts, from: 1960, to: 2026, decades: [1960, 1980, 2020] };
  const tally = {};
  for (let i = 0; i < 300; i++) {
    const g = E.newGame(SONGS, o);
    for (const t of g.teams) assert.ok(o.decades.includes(Math.floor(t.cards[0] / 10) * 10));
    for (const yt of g.deck.slice(0, 20)) { const d = Math.floor(by.get(yt).year / 10) * 10; tally[d] = (tally[d] ?? 0) + 1; }
  }
  assert.deepEqual(Object.keys(tally), ['1960', '1980', '2020']);
  for (const n of Object.values(tally)) assert.ok(Math.abs(n / 6000 - 1 / 3) < 0.04, String(n));
});
test('starting years come from the songs in play', () => {
  const opts = { names: ['A', 'B'], from: 1940, to: 2026, cats: ['queen'], target: 10 };
  const years = new Set(E.pool(SONGS, opts).map((s) => s.year));
  for (let i = 0; i < 200; i++) {
    const [a, b] = E.newGame(SONGS, opts).teams.map((t) => t.cards[0]);
    assert.ok(years.size < 2 || (years.has(a) && years.has(b) && a !== b));
  }
  assert.ok(E.span(E.pool(SONGS, { ...opts, cats: ['beatles'] })) < 19);
  assert.ok(E.span(E.pool(SONGS, { ...opts, cats: [] })) > 40);
});
test('naming earns a chip, placing earns the card, turn passes', () => {
  const { game: g } = E.score(game(), 1988, { namedBy: 0, placedBy: 0, exact: false });
  assert.equal(g.teams[0].chips, 2);
  assert.ok(g.teams[0].cards.includes(1988));
  assert.deepEqual(g.teams[0].cards, [...g.teams[0].cards].sort());
  assert.equal(g.turn, 1);
});
test('challenge chip is spent win or lose; a win steals the card', () => {
  const c = E.challenge(game());
  assert.equal(c.teams[1].chips, 0);
  assert.equal(E.canChallenge(c), false);
  const win = E.score(c, 1988, { ...none, placedBy: 1 }).game;
  assert.deepEqual([win.teams[1].cards.length, win.teams[1].chips, win.teams[0].cards.length], [2, 0, 1]);
  const lose = E.score(c, 1988, { ...none, placedBy: 0 }).game;
  assert.deepEqual([lose.teams[1].cards.length, lose.teams[1].chips], [1, 0]);
});
test('no challenge means no steal, and no chips means no challenge', () => {
  assert.equal(E.score(game(), 1988, { ...none, placedBy: 1 }).game.teams[1].cards.length, 1);
  const g = game(); g.teams[1].chips = 0;
  assert.equal(E.canChallenge(g), false);
});
test('the other team can steal the name chip', () => {
  assert.equal(E.score(game(), 1988, { ...none, namedBy: 1 }).game.teams[1].chips, 2);
});
test('chips stop at 5; double round pays 2; exact year pays 1', () => {
  const g = game(); g.surprise = 'double';
  assert.equal(E.score(g, 1988, { ...none, namedBy: 0, exact: true }).game.teams[0].chips, 4);
  g.teams[0].chips = 4;
  assert.equal(E.score(g, 1988, { ...none, namedBy: 0 }).game.teams[0].chips, 5);
});
test('winning card needs the name as well', () => {
  const g = cards(game(), 0, 9);
  assert.equal(E.score(g, 1988, { ...none, placedBy: 0 }).game.teams[0].cards.length, 9);
  assert.equal(E.score(g, 1988, { ...none, placedBy: 0, namedBy: 0 }).game.teams[0].cards.length, 10);
});
test('B gets a last turn; B can tie; ties play on', () => {
  let g = cards(cards(game(), 0, 9), 1, 9);
  g = E.score(g, 1988, { ...none, placedBy: 0, namedBy: 0 }).game;
  assert.equal(g.winner, null);
  const miss = E.score(E.draw(g), 1988, none).game;
  assert.equal(miss.winner, 0);
  const tie = E.score(E.draw(g), 1988, { ...none, placedBy: 1, namedBy: 1 }).game;
  assert.equal(tie.winner, null);
  assert.equal(tie.turn, 0);
});
test('skip costs 1, buy costs 3 and never gives the winning card', () => {
  const g = game();
  const s = E.skip(g);
  assert.equal(s.teams[0].chips, 0);
  assert.notEqual(s.current, g.current);
  assert.equal(E.canSkip(s), false);
  g.teams[0].chips = 3;
  const b = E.buy(g, SONGS);
  assert.deepEqual([b.game.teams[0].chips, b.game.teams[0].cards.length], [0, 2]);
  for (let i = 0; i < 100; i++) { // whatever the shuffle, buying uses exactly the next song
    const h = game(); h.teams[0].chips = 3;
    const r = E.buy(h, SONGS);
    assert.equal(r.song.yt, h.deck[0]);
    assert.deepEqual(r.game.deck, h.deck.slice(1));
  }
  assert.equal(E.canBuy(cards(g, 0, 9)), false);
});
test('songs heard before come last, longest ago first, and still spread across the years', () => {
  const o = { ...opts, cats: ['beatles'], from: 1960, to: 2026 };
  const all = E.pool(SONGS, o).map((s) => s.yt);
  const heard = Object.fromEntries([...all.slice(0, 10).map((y) => [y, 200]), ...all.slice(10, 20).map((y) => [y, 100])]);
  const { deck } = E.newGame(SONGS, o, Math.random, heard);
  assert.deepEqual([...deck].sort(), [...all].sort()); // nothing lost
  assert.deepEqual(deck.map((y) => heard[y] ?? 0), [...Array(all.length - 20).fill(0), ...Array(10).fill(100), ...Array(10).fill(200)]);
  // Game after game with everything selected: no repeats, and each decade still gets its share.
  const wide = { ...opts, from: 1960, to: 2019 }, by = new Map(SONGS.map((s) => [s.yt, s])), mem = {}, tally = {};
  for (let i = 1; i <= 20; i++) for (const y of E.newGame(SONGS, wide, Math.random, mem).deck.slice(0, 20)) {
    assert.ok(!mem[y]); mem[y] = i;
    const d = decade(by.get(y).year); tally[d] = (tally[d] ?? 0) + 1;
  }
  for (const n of Object.values(tally)) assert.ok(Math.abs(n / 400 - 1 / 6) < 0.09, JSON.stringify(tally));
});
test('recap: counts, streaks, steals, skips, buys and songs that stumped everyone', () => {
  let g = game();
  const play = (r) => { g = E.score(g.current ? g : E.draw(g), 1988, { ...none, ...r }).game; };
  play({ namedBy: 0, placedBy: 0 }); play({}); // A right, B stumped
  play({ placedBy: 0 });
  g = E.draw(g); g = E.challenge(g); play({ namedBy: 1, placedBy: 0 }); // A steals on B's turn
  play({}); play({ placedBy: 1 });
  g = E.draw(g); g.teams[0].chips = 5; const before = g.current; g = E.skip(g); play({ placedBy: 0 });
  g.teams[1].chips = 3; g = E.buy(g, SONGS).game;
  const r = E.recap(g);
  assert.deepEqual(r.teams, [{ named: 1, placed: 3, turns: 4, stolen: 1, streak: 2 }, { named: 1, placed: 1, turns: 3, stolen: 0, streak: 1 }]);
  assert.deepEqual([r.log.length, r.stumped.length], [9, 2]);
  assert.deepEqual(r.log[6], { yt: before, team: 0, skipped: true });
  assert.equal(r.log[8].bought, true);
  assert.equal(new Set(r.log.map((e) => e.yt)).size, 9);
  const old = game(); delete old.log; // a game saved before the update
  assert.equal(E.recap(E.score(old, 1988, none).game).log.length, 1);
});
test('running out of songs ends the game: most cards, then chips', () => {
  const g = cards(game(), 1, 4); g.deck = [];
  const end = E.draw(g);
  assert.deepEqual([end.winner, end.endReason], [1, 'songs']);
});
test('whereItGoes', () => {
  assert.equal(E.whereItGoes([1980, 1990], 1985), 'between 1980 and 1990');
  assert.equal(E.whereItGoes([1980], 1975), 'before 1980');
  assert.equal(E.whereItGoes([1980], 1999), 'after 1980');
  assert.equal(E.whereItGoes([1980], 1980), 'next to the other 1980');
  assert.equal(E.whereItGoes([1980, 1985, 1990], 1985), 'between 1980 and 1990, on either side of the other 1985');
});
test('1,000 random games all finish', () => {
  const some = SONGS.filter((_, i) => i % 6 === 0); // a smaller deck keeps this quick
  for (let i = 0; i < 1000; i++) {
    let g = E.newGame(some, { ...opts, surprise: true });
    let n = 0;
    while (g.winner === null) {
      g = E.draw(g);
      if (g.winner !== null) break;
      if (Math.random() < 0.3) g = E.challenge(g);
      const r = () => [0, 1, null][Math.floor(Math.random() * 3)];
      g = E.score(g, 1980, { namedBy: r(), placedBy: r(), exact: false }).game;
      assert.ok(g.teams.every((t) => t.chips >= 0 && t.chips <= 5));
      assert.ok(++n <= SONGS.length);
    }
  }
});

test('TV, Broadway and movie songs ask for the show, everything else the artist', () => {
  for (const s of SONGS.filter((x) => !askFor(x).only)) {
    const show = s.cats.some((c) => ['tv', 'broadway', 'movie'].includes(c));
    const film = s.cats.includes('film');
    assert.equal(Boolean(s.from), show || film, s.title);
    const want = show ? s.from : film ? `${s.artist} (${s.from})` : s.artist;
    assert.equal(askFor(s).answer, want);
  }
  assert.equal(askFor(SONGS.find((s) => s.from === 'Cheers')).what, 'TV show');
  assert.equal(askFor(SONGS.find((s) => s.from === 'Hamilton')).what, 'Broadway show');
});
