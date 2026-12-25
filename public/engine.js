// Game rules only: no screen, no audio. Every function takes a game and returns a new one.
export const CHIP_CAP = 5;
export const BUY_COST = 3;
const other = (t) => 1 - t;
const clone = (g) => structuredClone(g);

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Not music hits, so they stay out of "All" and only play when picked.
const EXTRAS = ['game', 'ad', 'viral', 'quote'];

const decadeOf = (year) => Math.floor(year / 10) * 10;

// `decades` (such as [1960, 1980]) narrows the range to just those; empty means every year from-to.
export function pool(songs, { from, to, cats, family, decades = [] }) {
  return songs.filter((s) => s.year >= from && s.year <= to && (!decades.length || decades.includes(decadeOf(s.year))) && !(family && s.adult) &&
    (!s.cats.includes('christmas') || cats.includes('christmas')) && // only when asked for
    (cats.length ? s.cats.some((c) => cats.includes(c)) : !EXTRAS.includes(s.cats[0])));
}

// Deals songs evenly across the chosen years instead of favoring decades with more songs.
// The range is cut into slices of about 10 years, and each gets an equal share of the deck. A slice with only
// a few songs gets less (3% per song), or the same songs would turn up in nearly every game.
export function spread(list, { from, to, decades = [] }, rnd = Math.random) {
  const count = decades.length || Math.max(1, Math.round((to - from + 1) / 10));
  const slices = Array.from({ length: count }, () => []);
  const sliceOf = (year) => (decades.length ? decades.indexOf(decadeOf(year))
    : Math.min(count - 1, Math.floor(((year - from) * count) / (to - from + 1))));
  for (const s of shuffle(list, rnd)) {
    slices[sliceOf(s.year)].push(s);
  }
  const used = slices.filter((x) => x.length).sort((x, y) => x.length - y.length);
  const turn = new Map(); // when each song comes up, spaced out by its slice's share
  let left = 1;
  used.forEach((slice, i) => {
    const share = Math.min(left / (used.length - i), slice.length * 0.03);
    left -= share;
    slice.forEach((s, j) => turn.set(s, (j + rnd()) / share));
  });
  return [...turn.keys()].sort((x, y) => turn.get(x) - turn.get(y));
}

// New songs come first, then the ones heard longest ago. `heard` maps a song to when its game began.
export function freshFirst(list, opts, heard = {}, rnd = Math.random) {
  const groups = new Map();
  for (const s of list) {
    const at = heard[s.yt] ?? 0;
    if (!groups.has(at)) groups.set(at, []);
    groups.get(at).push(s);
  }
  return [...groups.keys()].sort((x, y) => x - y).flatMap((at) => spread(groups.get(at), opts, rnd));
}

// How many years most of these songs cover, ignoring the odd early or late one.
export function span(list) {
  const y = list.map((s) => s.year).sort((p, q) => p - q);
  return y.length ? y[Math.floor((y.length - 1) * 0.95)] - y[Math.floor((y.length - 1) * 0.05)] : 0;
}

export function newGame(songs, opts, rnd = Math.random, heard = {}) {
  const { from, to } = opts;
  // Starting years come from the songs in play, so a Beatles game doesn't start a team at 2010.
  const fits = pool(songs, opts);
  const years = spread(fits, opts, rnd).map((s) => s.year);
  const a = years[0] ?? from;
  const b = years.find((y) => y !== a) ?? (a < to ? a + 1 : Math.max(from, a - 1));
  return {
    opts,
    teams: [
      { name: opts.names[0], chips: 1, cards: [a] },
      { name: opts.names[1], chips: 1, cards: [b] },
    ],
    turn: 0, round: 1,
    deck: freshFirst(fits, opts, heard, rnd).map((s) => s.yt),
    log: [], // every song played, for the recap
    current: null, surprise: null, challenged: false, winner: null, endReason: null,
  };
}

// Take the next song off the deck. With surprise rounds on, about 1 turn in 4 has a twist.
export function draw(g0, rnd = Math.random, keepSurprise = false) {
  const g = clone(g0);
  g.current = g.deck.shift() ?? null;
  g.challenged = false;
  if (!keepSurprise) {
    g.surprise = g.opts.surprise && rnd() < 0.25 ? (rnd() < 0.5 ? 'short' : 'double') : null;
  }
  if (!g.current) finish(g, 'songs');
  return g;
}

export const canSkip = (g) => g.teams[g.turn].chips >= 1 && g.deck.length > 0;
export function skip(g0, rnd) {
  if (!canSkip(g0)) return g0;
  const g = clone(g0);
  g.teams[g.turn].chips--;
  note(g, { skipped: true });
  return draw(g, rnd, true);
}

export const canChallenge = (g) => !g.challenged && g.teams[other(g.turn)].chips >= 1;
export function challenge(g0) {
  if (!canChallenge(g0)) return g0;
  const g = clone(g0);
  g.teams[other(g.turn)].chips--; // spent win or lose
  g.challenged = true;
  return g;
}

// The winning card can't be bought; it has to be earned.
export const canBuy = (g) => g.teams[g.turn].chips >= BUY_COST && g.deck.length > 1 &&
  g.teams[g.turn].cards.length < g.opts.target - 1;
export function buy(g0, songs) {
  if (!canBuy(g0)) return { game: g0, song: null };
  const g = clone(g0);
  const next = g.deck.shift();
  const song = songs.find((s) => s.yt === next);
  const t = g.teams[g.turn];
  t.chips -= BUY_COST;
  addCard(t, song.year);
  note(g, { yt: next, bought: true });
  return { game: g, song };
}

// Games saved before the recap existed have no log yet.
function note(g, entry) { (g.log ??= []).push({ yt: g.current, team: g.turn, ...entry }); }

function addCard(team, year) {
  team.cards.push(year);
  team.cards.sort((x, y) => x - y);
}

// namedBy: 0, 1 or null.  placedBy: 0, 1 or null.  exact: active team called the exact year.
export function score(g0, year, { namedBy, placedBy, exact }) {
  const g = clone(g0);
  const notes = [];
  const earn = (t, n) => {
    const team = g.teams[t];
    const got = Math.min(n, CHIP_CAP - team.chips);
    team.chips += got;
    notes.push(got > 0 ? `${team.name}: take ${got} chip${got > 1 ? 's' : ''}`
      : `${team.name}: already at the ${CHIP_CAP}-chip limit`);
  };
  if (namedBy !== null) earn(namedBy, g.surprise === 'double' ? 2 : 1);
  if (exact && g.opts.exact) earn(g.turn, 1);

  if (placedBy === other(g.turn) && !g.challenged) placedBy = null;
  note(g, { named: namedBy, placed: placedBy });
  if (placedBy !== null) {
    const t = g.teams[placedBy];
    if (t.cards.length >= g.opts.target - 1 && namedBy !== placedBy) {
      notes.push(`${t.name}: no card. The winning card needs the song named too`);
    } else {
      addCard(t, year);
      notes.push(`${t.name}: write ${year} on the slip and keep it`);
    }
  } else {
    notes.push('Nobody keeps the slip');
  }
  if (g.challenged) notes.push(`${g.teams[other(g.turn)].name}: the challenge chip is spent`);

  // Teams get equal turns, so a win is only checked once Team B has played.
  if (g.turn === 1) {
    const [a, b] = g.teams.map((t) => t.cards.length);
    if (Math.max(a, b) >= g.opts.target && a !== b) finish(g, 'target');
    g.round++;
  }
  if (g.winner === null) g.turn = other(g.turn);
  g.current = null;
  g.surprise = null;
  g.challenged = false;
  return { game: g, notes };
}

function finish(g, reason) {
  const [a, b] = g.teams;
  g.endReason = reason;
  const d = a.cards.length - b.cards.length || a.chips - b.chips;
  g.winner = d > 0 ? 0 : d < 0 ? 1 : 'tie';
}

// End-of-game stats. A streak counts a team's own turns in a row with the slip in the right spot.
export function recap(g) {
  const log = g.log ?? [];
  const played = log.filter((e) => !e.skipped && !e.bought);
  return {
    log,
    stumped: played.filter((e) => e.named === null && e.placed === null),
    teams: g.teams.map((_, t) => {
      let run = 0, streak = 0;
      for (const e of played.filter((x) => x.team === t)) { run = e.placed === t ? run + 1 : 0; streak = Math.max(streak, run); }
      return {
        named: played.filter((e) => e.named === t).length,
        placed: played.filter((e) => e.team === t && e.placed === t).length,
        turns: played.filter((e) => e.team === t).length,
        stolen: played.filter((e) => e.team !== t && e.placed === t).length,
        streak,
      };
    }),
  };
}

// "between 1985 and 1992", so the table can check a placement at a glance.
export function whereItGoes(cards, year) {
  const lo = cards.filter((c) => c < year).at(-1);
  const hi = cards.find((c) => c > year);
  const same = cards.includes(year) ? `, on either side of the other ${year}` : '';
  if (lo === undefined && hi === undefined) return `next to the other ${year}`;
  if (lo === undefined) return `before ${hi}${same}`;
  if (hi === undefined) return `after ${lo}${same}`;
  return `between ${lo} and ${hi}${same}`;
}
