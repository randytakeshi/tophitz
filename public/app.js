import { CATEGORIES, SONGS, askFor } from './songs.js';
import * as E from './engine.js';

const $app = document.getElementById('app');
const $wrap = document.getElementById('player-wrap');
const KEY = 'tophitz-v1';
const SOUND_CHECK = 'dQw4w9WgXcQ'; // not in the song list, so it gives nothing away
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const songBy = (yt) => SONGS.find((s) => s.yt === yt);

const DECADES = [1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
const defaults = { names: ['Team A', 'Team B'], from: 1960, to: 2026, decades: [], cats: [], target: 10, exact: false, surprise: false, family: false };
let S = { view: 'setup', game: null, opts: defaults };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}

// What this phone remembers between games: songs heard (and when that game began), and clips reported as bad.
const MEMORY = 'tophitz-memory';
let memory = { heard: {}, bad: {} };
try { memory = { ...memory, ...JSON.parse(localStorage.getItem(MEMORY)) }; } catch {}
const remember = () => { try { localStorage.setItem(MEMORY, JSON.stringify(memory)); } catch {} };
const heardIt = (yt) => { memory.heard[yt] = S.game.at ?? Date.now(); remember(); };
const goodSongs = () => SONGS.filter((s) => !memory.bad[s.yt]);
const reported = () => SONGS.filter((s) => memory.bad[s.yt]); // a clip that has been replaced drops off by itself
const reportText = () => ['topHitz clips to fix:', ...reported().map((s) => `${s.yt} | ${s.year} | ${s.title} | ${s.artist} | ${memory.bad[s.yt]}`)].join('\n');
navigator.storage?.persist?.().catch(() => {}); // ask the browser to keep it

let forgetting = false; // "Forget them" needs a second tap
let sent = '';          // what happened to the list of reported clips
let unlocked = false;   // has the player made sound since this page loaded?
let sensor = false;     // are tilt readings arriving?
let faceDown = false;
let armed = false;       // a song only starts on a fresh flip, not if the phone was already face down
let message = '';
let timer = null;
let form = {};

function go(view, extra = {}) {
  clearInterval(timer);
  if (view === 'flip') armed = !faceDown;
  S = { ...S, view, ...extra };
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  render();
  scrollTo(0, 0);
}

/* ---------- YouTube ---------- */
let player = null, playerReady = false, started = false, failures = 0, shortTimer = null;
let loaded = null;                      // the song that has got past any ad and can replay without a new one
let buffered = false, adPlaying = false, loadedAt = 0;
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    videoId: SOUND_CHECK,
    playerVars: { playsinline: 1, controls: 1, rel: 0, fs: 0, iv_load_policy: 3 },
    events: { onReady: () => { playerReady = true; if (S.view === 'sound') render(); }, onStateChange, onError },
  });
};
const api = document.createElement('script');
api.src = 'https://www.youtube.com/iframe_api';
api.onerror = () => { message = "Couldn't reach YouTube. Check the internet connection, then reload."; render(); };
document.head.append(api);

function onStateChange({ data }) {
  // YouTube doesn't announce ads. During one, the player goes from "buffering" back to "not started".
  if (data === YT.PlayerState.BUFFERING) buffered = true;
  if (data === YT.PlayerState.UNSTARTED && buffered && !started) adPlaying = true;
  if (data === YT.PlayerState.PLAYING) {
    adPlaying = false;
    if (S.view === 'ad') { // the ad is over and the song has begun: hide it and wait for the flip
      $wrap.hidden = true;
      player.pauseVideo();
      loaded = S.game.current;
      message = "The ad's done and your song is ready.";
      return go('flip');
    }
    if ($wrap.hidden) { player.pauseVideo(); return; } // loaded too late: the phone is already up
    if (S.view === 'listen') loaded = S.game.current;
    if (S.view === 'sound' && !unlocked) { unlocked = true; render(); }
    if (S.view === 'listen' && !started) {
      started = true;
      failures = 0;
      heardIt(S.game.current);
      const t = document.getElementById('listen-title');
      if (t) t.textContent = 'Listening…';
      if (S.game.surprise === 'short') {
        shortTimer = setTimeout(() => { player.pauseVideo(); if (S.manual) stopListening(); }, 10000);
      }
    }
  }
  if (data === YT.PlayerState.ENDED && S.view === 'listen') {
    if (S.manual) stopListening();
    else { player.seekTo(songBy(S.game.current).start ?? 0, true); player.playVideo(); } // short clips replay until the lift
  }
}

function onError({ data }) {
  console.warn('topHitz: video would not play', data);
  if (S.view !== 'listen' && S.view !== 'ad') { message = `That video wouldn't play (YouTube error ${data}).`; return render(); }
  if (++failures >= 3) {
    message = "Three videos in a row wouldn't play. Check the internet connection and try again.";
    failures = 0;
    return go('flip');
  }
  const game = E.draw(S.game, Math.random, true); // quietly swap in another song
  if (game.winner !== null) return go('over', { game });
  S.game = game;
  localStorage.setItem(KEY, JSON.stringify(S));
  load();
}

function load() {
  started = false;
  buffered = false;
  adPlaying = false;
  loadedAt = Date.now();
  const s = songBy(S.game.current);
  if (loaded === s.yt) {
    player.seekTo(s.start ?? 0, true);
    player.playVideo();
    return;
  }
  loaded = null;
  player.loadVideoById({ videoId: s.yt, startSeconds: s.start ?? 0 });
}
function listen(manual) {
  if (!playerReady) { message = 'The YouTube player is still loading. Try again in a moment.'; return render(); }
  message = '';
  started = false; // before drawing the screen, or it says Listening too early
  go('listen', { manual });
  load();
}
function stopListening() {
  if (!started && (adPlaying || Date.now() - loadedAt > 8000)) return go('ad'); // leave it playing, with Skip in reach
  $wrap.hidden = true; // hide first: the video title must not show
  clearTimeout(shortTimer);
  player.pauseVideo();
  if (!started) {
    message = "The song hadn't started yet. Try again.";
    return go('flip');
  }
  form = {};
  go('answer');
}

/* ---------- Tilt sensor: 1 = face up, -1 = face down ---------- */
addEventListener('deviceorientation', (e) => {
  if (e.beta === null || e.gamma === null) return;
  if (!sensor) { sensor = true; if (S.view === 'flip') render(); }
  const up = Math.cos(e.beta * Math.PI / 180) * Math.cos(e.gamma * Math.PI / 180);
  const was = faceDown;
  if (up < -0.9) faceDown = true; else if (up > -0.75) { faceDown = false; armed = true; }
  if (faceDown && armed && S.view === 'flip' && unlocked) { armed = false; listen(false); }
  if (was && !faceDown && S.view === 'listen' && !S.manual) stopListening();
});
async function askForSensor() {
  try {
    if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission();
  } catch { /* declined or unavailable: the no-flip button still works */ }
}

/* ---------- Keep the screen on ---------- */
let lock = null;
async function keepAwake() {
  try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.game) keepAwake(); });

/* ---------- Screens ---------- */
const board = (g) => `<div class="board">${g.teams.map((t, i) => `
  <section class="side team-${i}">
    <header><b>${esc(t.name)}</b><span class="stack" role="img" aria-label="${t.chips} chips">${'<i class="chip"></i>'.repeat(t.chips) || '<span class="muted">no chips</span>'}</span></header>
    <div class="slips">${t.cards.map((c) => `<span class="slip">${c}</span>`).join('')}</div>
    <p class="muted" style="margin-top:8px">${t.cards.length} of ${g.opts.target} slips</p>
  </section>`).join('')}</div>`;
const btn = (act, label, cls = '', off = false) => `<button class="btn ${cls}" data-act="${act}" ${off ? 'disabled' : ''}>${label}</button>`;
const pick = (group, val, label) => `<button class="pick" data-act="set" data-group="${group}" data-val="${val}" aria-pressed="${form[group] === val}">${label}</button>`;
const twist = { short: 'Surprise round: you only get 10 seconds.', double: 'Surprise round: naming it is worth 2 chips.' };
// The answer as shown on screen: the song plus artist or show, or just the one thing to name.
const named = (s) => {
  const a = askFor(s);
  if (a.only) return `<span class="song">${esc(a.answer)}</span>${a.detail ? `<small>${esc(a.detail)}</small>` : ''}`;
  return `<span class="song">${esc(s.title)}</span><span>${esc(a.answer)}</span>${s.from && a.answer === s.from ? `<small>Performed by ${esc(s.artist)}</small>` : ''}`;
};
// Reporting a clip. Before the answer it swaps the song; after it, the turn carries on.
const BEFORE = ['Slow start', 'Gives away the answer', 'Bad sound'];
const AFTER = ['Wrong song or scene', 'Wrong year', ...BEFORE];
const badClip = (reasons, closed, open) => (!form.bad ? `<button class="link" data-act="bad">${closed}</button>`
  : `<section><h2>What's wrong with it?</h2><p class="muted">${open}</p><div class="chips" style="margin-top:8px">${reasons.map((r) => `<button class="pick" data-act="bad-why" data-val="${r}" aria-pressed="${memory.bad[S.game.current] === r}">${r}</button>`).join('')}</div></section>`);

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const recap = (g) => {
  const r = E.recap(g), name = (t) => esc(g.teams[t].name);
  if (!r.log.length) return '';
  const what = (e) => {
    if (e.skipped) return `${name(e.team)} skipped it`;
    if (e.bought) return `${name(e.team)} bought it`;
    if (e.named === null && e.placed === null) return 'Nobody got it';
    if (e.named === e.placed) return `${name(e.named)} named it and placed it`;
    return [e.named !== null && `${name(e.named)} named it`, e.placed !== null && `${name(e.placed)} placed it`].filter(Boolean).join(', ');
  };
  const title = (e) => { const s = songBy(e.yt); return s ? esc(askFor(s).only ? askFor(s).answer : s.title) : ''; };
  const stumped = r.stumped.map(title).filter(Boolean);
  return `<section><h2>How it went</h2><ul>
      ${r.teams.map((t, i) => `<li>${name(i)}: named ${t.named}, placed ${t.placed} of ${t.turns}${t.streak > 1 ? `, best streak ${t.streak} in a row` : ''}${t.stolen ? `, ${plural(t.stolen, 'challenge')} won` : ''}</li>`).join('')}
      ${stumped.length ? `<li>Stumped everyone: ${list(stumped.length > 4 ? [...stumped.slice(0, 3), `${stumped.length - 3} more`] : stumped)}</li>` : ''}</ul></section>
    <section><h2>Songs you played</h2><p class="muted">Tap one to watch it on YouTube.</p><ol class="played">
      ${r.log.map((e) => { const s = songBy(e.yt); if (!s) return ''; const a = askFor(s); return `<li><a href="https://www.youtube.com/watch?v=${s.yt}" target="_blank" rel="noopener"><span class="slip">${s.year}</span><span><b>${title(e)}</b>${a.only ? '' : ` <span>${esc(a.answer)}</span>`}<small>${what(e)}</small></span></a></li>`; }).join('')}</ol></section>`;
};
const RULES = `<details><summary>How to play</summary><ul>
  <li>Each team starts with 1 chip and 1 slip of paper with a year on it.</li>
  <li>On your turn, start a song and lay the phone face down. Lift it to stop the music.</li>
  <li>Name the song and artist to win a chip. For TV, Broadway and musical movies, name the show or movie instead of the artist. For other movie songs, either one counts. For cartoons, video games, commercials, viral videos and movie lines, just name the show, game, brand, video or movie.</li>
  <li>Put a blank slip where the song's year belongs in your line. If it's right, write the year on it and keep it.</li>
  <li>The other team can spend a chip to challenge by placing it where they think the slip goes. If you're wrong and they're right, they get the slip.</li>
  <li>If you can't name the song, the other team can try for the chip.</li>
  <li>Spend 1 chip to skip a song, or 3 to buy a slip. Hold up to 5 chips.</li>
  <li>If a clip is a dud and both teams agree, tap Bad clip to swap it for free. It won't come up again.</li>
  <li>This phone remembers the songs you've heard and saves them for last.</li>
  <li>Your winning slip only counts if you also name the song. Both teams get the same number of turns.</li>
  <li>A song's year is when it peaked on the US chart. For Broadway, TV and musical movies, it's the year they premiered. For album tracks and K-Pop that missed the US chart, it's the year they came out. For Christmas songs, it's the year the recording came out.</li>
  <li>For cartoons, the year is when the show first aired in the US. For video games, it's when the game came out. For commercials, it's when the ad first ran. For viral videos, it's when they took off. For movie lines, it's when the movie opened.</li>
  <li>Christmas songs, video games, commercials, viral videos and movie lines only play when you pick them.</li>
</ul></details>`;

const views = {
  setup() {
    const o = S.opts;
    const fits = E.pool(goodSongs(), o), n = fits.length;
    const old = fits.filter((s) => memory.heard[s.yt]).length, total = SONGS.filter((s) => memory.heard[s.yt]).length, bad = reported();
    const seen = n < 8 || !old ? '' : old === n ? " You've heard them all, so the ones from longest ago come first." : ` You've heard ${old} of them, so the other ${n - old} come first.`;
    const years = (sel) => Array.from({ length: 87 }, (_, i) => 1940 + i).map((y) => `<option ${y === sel ? 'selected' : ''}>${y}</option>`).join('');
    const warn = n < 8 ? `Only ${n} ${n === 1 ? 'song matches' : 'songs match'}. Widen the years or add categories to play.`
      : n < o.target * 3 ? `${n} songs match. The game may run out before someone gets ${o.target} slips; if so, the most slips wins.`
        : E.span(fits) < 19 ? `${n} songs match, mostly from a few close years, so expect lots of ties. Add more years or another category for an easier game.` : `${n} songs match.`;
    return `<h1>topHitz</h1>
      ${/^[\d.]+$/.test(location.hostname) ? '<p class="note">Songs won\'t play at this address. Open the tophitz.local address shown on the Mac instead.</p>' : ''}
      <div class="two"><label class="field">First team<input type="text" maxlength="18" data-name="0" value="${esc(o.names[0])}"></label>
      <label class="field">Second team<input type="text" maxlength="18" data-name="1" value="${esc(o.names[1])}"></label></div>
      <div class="two"><label class="field">From<select data-opt="from">${years(o.from)}</select></label>
      <label class="field">To<select data-opt="to">${years(o.to)}</select></label></div>
      <div class="chips" role="group" aria-label="Decades">${DECADES.map((d) => `<button class="pick" data-act="decade" data-val="${d}" aria-pressed="${(o.decades ?? []).includes(d)}">’${String(d).slice(2)}s</button>`).join('')}</div>
      <section><h2>Categories</h2><div class="chips">
        <button class="pick" data-act="cat" data-val="" aria-pressed="${!o.cats.length}">All</button>
        ${CATEGORIES.map(([k, l]) => `<button class="pick" data-act="cat" data-val="${k}" aria-pressed="${o.cats.includes(k)}">${l}</button>`).join('')}</div></section>
      <label class="field">Slips to win<select data-opt="target">${[5, 7, 10].map((t) => `<option ${t === o.target ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <section><h2>Extras</h2>
        <label class="row"><span>Family friendly: leave out grown-up songs and movie scenes</span><input type="checkbox" data-opt="family" ${o.family ? 'checked' : ''}></label>
        <label class="row"><span>Bonus chip for calling the exact year</span><input type="checkbox" data-opt="exact" ${o.exact ? 'checked' : ''}></label>
        <label class="row"><span>Surprise rounds</span><input type="checkbox" data-opt="surprise" ${o.surprise ? 'checked' : ''}></label></section>
      ${RULES}
      ${total ? `<section><h2>Songs you've heard</h2><p class="muted">This phone remembers ${plural(total, 'song')} and saves ${total === 1 ? 'it' : 'them'} for last.</p>
        <button class="link" data-act="forget">${forgetting ? 'Tap again to forget them' : 'Forget them'}</button></section>` : ''}
      ${bad.length ? `<section><h2>Clips you reported</h2><p class="muted">These won't come up again. Send the list to whoever looks after the songs.</p>
        <ul class="reports">${bad.map((s) => `<li><span>${esc(s.title)} <small>${esc(memory.bad[s.yt])}</small></span><button class="link" data-act="restore" data-val="${s.yt}" aria-label="Put back ${esc(s.title)}">Put back</button></li>`).join('')}</ul>
        ${sent ? `<p class="note" role="status">${esc(sent)}</p>` : ''}${btn('send', 'Send the list', 'alt wide')}</section>` : ''}
      <div class="push"><p class="note" role="status">${warn}${seen}</p>${btn('new', 'Set up the table', '', n < 8)}</div>`;
  },
  sound() {
    return `<h1>Sound check</h1>
      <p>Turn the volume up, then tap play on the video above. This lets songs start by themselves later. If an ad plays first, let it finish or skip it.</p>
      ${message ? `<p class="note">${esc(message)}</p>` : ''}
      <p class="muted">On iPhone, you'll be asked to allow motion access next. That's how the phone knows it's face down.</p>
      <div class="push">${btn('sound-ok', unlocked ? 'I can hear it' : 'Waiting for the video…', '', !unlocked)}</div>`;
  },
  deal() {
    const g = S.game;
    return `<h1>Write your first slips</h1>
      <p>Write your year on a slip of paper, put it in front of you, and take 1 chip.</p>
      ${g.teams.map((t, i) => `<div class="answer"><small>${esc(t.name)}</small><span class="year">${t.cards[0]}</span></div>`).join('')}
      <div class="push">${btn('ready', "We're ready")}</div>`;
  },
  ready() {
    const g = S.game;
    return `<h1><span class="team">${esc(g.teams[g.turn].name)}</span>, you're up</h1>
      ${S.bought ? `<div class="answer"><small>Write this on a slip and hand over 3 chips</small><span class="year">${S.bought.year}</span>${named(S.bought)}</div>` : ''}
      ${board(g)}
      <div class="push">${btn('start', 'Start a song')}
      ${E.canBuy(g) ? btn('buy', 'Buy a slip for 3 chips', 'alt') : ''}
      <button class="link" data-act="quit">${S.quitting ? 'Tap again to end this game' : 'End game'}</button></div>`;
  },
  flip() {
    const tw = S.game.surprise ? `<p class="note">${twist[S.game.surprise]}</p>` : '';
    return `<h1>${sensor ? 'Lay the phone face down' : 'Turn the screen away'}</h1>
      ${tw}<p>${sensor ? 'The song starts when the phone is flat on the table. Lift it to stop the music and answer. If you hear an ad, let it finish, or lift the phone to skip it.'
        : 'The video shows the song title, so point the screen away from everyone before you tap play.'}</p>
      ${message ? `<p class="note" role="status">${esc(message)}</p>` : ''}
      <div class="push">${sensor ? btn('manual', 'Play without flipping', 'alt') : btn('manual', 'Play the song')}</div>`;
  },
  listen() {
    return `<h1 id="listen-title">${started ? 'Listening…' : 'Starting the song…'}</h1>
      <p>${S.manual ? 'No peeking. If an ad plays first, tap Skip on the video. Tap stop when you know the song.' : 'Lift the phone when you know it.'}</p>
      <div class="push">${btn('stop', 'Stop the music')}</div>`;
  },
  ad() {
    return `<h1>YouTube is playing an ad</h1>
      <p>Tap Skip on the video if you see it. The song will wait until you flip the phone.</p>
      <div class="push">${btn('retry', 'Nothing playing? Try again', 'alt')}</div>`;
  },
  answer() {
    const g = S.game, a = askFor(songBy(g.current)), rival = esc(g.teams[1 - g.turn].name);
    return `<h1><span class="team">${esc(g.teams[g.turn].name)}</span>, lock it in</h1>
      ${a.only ? `<p class="note">${a.kind}: just name the ${a.what}.</p>`
        : a.kind ? `<p class="note">${a.kind}: name the ${a.what}${a.what.startsWith('artist') ? '. Either one counts' : ', not the artist'}.</p>` : ''}
      <ul><li>Say the ${a.only ? `name of the ${a.what}` : `song and the ${a.what}`} out loud.</li><li>Put a blank slip where it belongs in your line.</li>
      <li>Can't name it? ${rival} can try for the chip.</li>
      ${g.opts.exact ? '<li>Want a bonus chip? Call the exact year now.</li>' : ''}</ul>
      ${g.teams[g.turn].cards.length >= g.opts.target - 1 ? `<p class="note">This could be the winning slip. You have to name the ${a.only ? a.what : 'song'} too.</p>` : ''}
      <div class="push">${btn('placed', 'Slip is down')}${btn('replay', 'Hear it again', 'alt')}
      ${E.canSkip(g) ? btn('skip', 'Skip this song for 1 chip', 'alt') : ''}
      ${g.deck.length ? badClip(BEFORE, 'Bad clip? Swap it', 'If both teams agree, pick a reason and you\'ll get a new song for free.') : ''}</div>`;
  },
  challenge() {
    const g = S.game;
    return `<div class="team-${1 - g.turn}" style="display:contents"><h1><span class="team">${esc(g.teams[1 - g.turn].name)}</span>, challenge it?</h1>
      <div class="big" id="count" role="timer">10</div>
      <p>If you think the slip is in the wrong place, tap challenge, then put a chip where it should go. You lose the chip either way.</p>
      <div class="push">${btn('challenge', 'Challenge')}${btn('no-challenge', 'No challenge', 'alt')}</div></div>`;
  },
  locked() {
    const g = S.game, rival = esc(g.teams[1 - g.turn].name);
    return `<h1>Ready for the answer?</h1>
      <p>${g.challenged ? `${rival}, put your chip where you think the slip goes.` : 'No challenge this time.'}</p>
      <div class="push">${btn('reveal', 'Show the answer')}</div>`;
  },
  reveal() {
    const g = S.game, s = songBy(g.current), a = askFor(s), me = g.teams[g.turn], rival = g.teams[1 - g.turn], r = 1 - g.turn;
    const both = form.named !== undefined && form.placed !== undefined;
    return `<div class="answer"><span class="year">${s.year}</span>${named(s)}</div>
      <p><b class="team">${esc(me.name)}</b>: the slip goes ${E.whereItGoes(me.cards, s.year)}.</p>
      <section><h2>Who named the ${a.only ? '' : 'song and '}${a.what}?</h2><div class="chips">${pick('named', String(g.turn), esc(me.name))}${pick('named', String(r), esc(rival.name))}${pick('named', 'none', 'Nobody')}</div></section>
      <section><h2>Who had the right spot?</h2><div class="chips">${pick('placed', String(g.turn), esc(me.name))}${g.challenged ? pick('placed', String(r), `${esc(rival.name)} (challenge)`) : ''}${pick('placed', 'none', 'Nobody')}</div></section>
      ${g.opts.exact ? `<label class="row"><span>${esc(me.name)} called the exact year</span><input type="checkbox" data-exact ${form.exact ? 'checked' : ''}></label>` : ''}
      <div class="push">${btn('score', 'Score it', '', !both)}${btn('encore', 'Watch the video', 'alt')}
      ${badClip(AFTER, memory.bad[s.yt] ? 'Clip reported. Change it?' : 'Report a bad clip', memory.bad[s.yt] ? 'Reported. It won\'t come up again. Tap the reason again to undo.' : 'Pick a reason and it won\'t come up again.')}</div>`;
  },
  result() {
    const g = S.game;
    return `<h1>${g.winner !== null ? 'Final turn' : 'Settle up'}</h1><ul>${S.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>${board(g)}
      <div class="push">${g.winner !== null ? btn('over', 'See who won') : btn('ready', `${esc(g.teams[g.turn].name)}'s turn`)}${btn('undo', 'Fix the scoring', 'alt')}</div>`;
  },
  over() {
    const g = S.game;
    return `<h1>${g.winner === null ? 'Good game!' : g.winner === 'tie' ? "It's a tie!" : `<span class="team-${g.winner}"><span class="team">${esc(g.teams[g.winner].name)}</span></span> wins!`}</h1>
      ${g.endReason === 'songs' ? '<p>You played every song that matched. Most slips wins, then most chips.</p>' : ''}
      ${g.winner === null ? '<p>You stopped early, so there\'s no winner this time.</p>' : ''}
      ${board(g)}${recap(g)}<div class="push">${btn('again', 'New game')}</div>`;
  },
};

const needsSound = ['ready', 'flip', 'listen', 'ad', 'answer'];
function render() {
  // After a reload, the player needs one tap before it can start songs again.
  if (!unlocked && needsSound.includes(S.view)) {
    S.resume = ['listen', 'ad'].includes(S.view) ? 'flip' : S.view;
    S.view = 'sound';
  }
  $wrap.hidden = !(['sound', 'listen', 'ad'].includes(S.view) || (S.view === 'reveal' && S.encore));
  $app.className = S.game ? `team-${S.game.turn}` : '';
  $app.innerHTML = views[S.view]();
  if (S.view === 'challenge') {
    clearInterval(timer);
    let n = 10;
    timer = setInterval(() => {
      if (--n <= 0) return go('locked');
      document.getElementById('count').textContent = n;
    }, 1000);
  }
}

const actions = {
  decade(b) { // tap one or more; From and To follow along
    const d = Number(b.dataset.val), old = S.opts.decades ?? [];
    const decades = (old.includes(d) ? old.filter((x) => x !== d) : [...old, d]).sort();
    const range = decades.length ? { from: decades[0], to: Math.min(decades.at(-1) + 9, defaults.to) } : { from: defaults.from, to: defaults.to };
    S.opts = { ...S.opts, decades, ...range };
    render();
  },
  cat(b) {
    const v = b.dataset.val, c = S.opts.cats;
    const cats = !v ? [] : c.includes(v) ? c.filter((x) => x !== v) : [...c, v];
    S.opts = { ...S.opts, cats };
    render();
  },
  new() {
    const names = S.opts.names.map((n, i) => n.trim() || defaults.names[i]);
    const opts = { ...S.opts, names };
    message = sent = '';
    forgetting = false;
    keepAwake();
    go(unlocked ? 'deal' : 'sound', { opts, game: { ...E.newGame(goodSongs(), opts, Math.random, memory.heard), at: Date.now() }, resume: 'deal', bought: null, quitting: false });
  },
  async 'sound-ok'() {
    const ask = askForSensor(); // must start inside the tap
    player.pauseVideo();
    keepAwake();
    await ask;
    go(S.resume ?? 'deal');
  },
  ready() { go('ready', { bought: null, quitting: false }); },
  start() {
    message = '';
    const game = E.draw(S.game);
    go(game.winner !== null ? 'over' : 'flip', { game, bought: null, quitting: false });
  },
  buy() { const { game, song } = E.buy(S.game, SONGS); if (song) heardIt(song.yt); go('ready', { game, bought: song }); },
  quit() {
    if (!S.quitting) return go('ready', { quitting: true });
    S.game.log?.length ? go('over', { quitting: false }) : go('setup', { game: null, quitting: false });
  },
  bad() { form.bad = true; render(); },
  'bad-why'(b) {
    const yt = S.game.current, why = b.dataset.val;
    if (S.view === 'reveal' && memory.bad[yt] === why) delete memory.bad[yt]; else memory.bad[yt] = why;
    remember();
    if (S.view !== 'answer') return render();
    message = "Thanks. That clip won't come up again. Here's a new song.";
    go('flip', { game: E.draw(S.game, Math.random, true) });
  },
  restore(b) { delete memory.bad[b.dataset.val]; remember(); render(); },
  forget() {
    if (forgetting) { memory.heard = {}; remember(); }
    forgetting = !forgetting;
    render();
  },
  async send() {
    const text = reportText();
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      sent = 'Copied. Paste it into a message.';
    } catch (e) {
      if (e.name === 'AbortError') return; // closed the share sheet
      sent = "Couldn't share the list from this browser.";
    }
    render();
  },
  manual() { listen(true); },
  stop() { stopListening(); },
  retry() { $wrap.hidden = true; player.pauseVideo(); loaded = null; message = ''; go('flip'); },
  replay() { message = ''; go('flip'); },
  skip() { message = ''; const game = E.skip(S.game); go(game.winner !== null ? 'over' : 'flip', { game }); },
  placed() { go(E.canChallenge(S.game) ? 'challenge' : 'locked'); },
  challenge() { go('locked', { game: E.challenge(S.game) }); },
  'no-challenge'() { go('locked'); },
  reveal() { form = {}; go('reveal', { encore: false }); },
  set(b) { form[b.dataset.group] = b.dataset.val; render(); },
  encore() { go('reveal', { encore: true }); load(); },
  score() {
    if (S.encore) player.pauseVideo();
    const who = (v) => (v === 'none' ? null : Number(v));
    const { game, notes } = E.score(S.game, songBy(S.game.current).year, { namedBy: who(form.named), placedBy: who(form.placed), exact: Boolean(form.exact) });
    go('result', { game, notes, before: S.game, encore: false });
  },
  undo() { form = {}; go('reveal', { game: S.before, encore: false }); },
  over() { go('over'); },
  again() { go('setup', { game: null }); },
};
$app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) actions[b.dataset.act](b);
});
$app.addEventListener('change', (e) => {
  const d = e.target.dataset;
  if ('exact' in d) { form.exact = e.target.checked; return; }
  if (!d.opt) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
  const o = { ...S.opts, [d.opt]: v };
  if (d.opt === 'from' || d.opt === 'to') o.decades = []; // exact years replace the decade buttons
  if (o.from > o.to) { if (d.opt === 'from') o.to = o.from; else o.from = o.to; }
  S.opts = o;
  render();
});
$app.addEventListener('input', (e) => {
  if (e.target.dataset.name) S.opts = { ...S.opts, names: S.opts.names.map((n, i) => (i === Number(e.target.dataset.name) ? e.target.value : n)) };
});

if (S.game) keepAwake();
render();
