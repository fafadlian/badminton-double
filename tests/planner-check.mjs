// Checks the game planner in index.html keeps its promises.
// Run from the repo root:  node tests/planner-check.mjs
// Exits with code 1 if any check fails.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/g).map(s => s.slice(8, -9)).find(s => s.includes('function planGames'));
const start = script.indexOf('function mulberry32');
const end = script.indexOf('// ---------- state');
if (start < 0 || end < 0) { console.error('Could not find the planner section in index.html'); process.exit(1); }
const X = {};
new Function('X', script.slice(start, end) + ';X.planGames=planGames;X.planTwoCourts=planTwoCourts;X.twoCourtHorizon=twoCourtHorizon;X.buildStats=buildStats;X.pk=pk;X.mulberry32=mulberry32;')(X);

const NAMES = ['Ana', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jon', 'Kat', 'Leo', 'Mia', 'Ned', 'Ola', 'Pip', 'Quin', 'Ray', 'Sam', 'Tia'];
const gamesToPairAll = n => Math.ceil(n * (n - 1) / 4);
let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('  FAIL ' + msg); } };

function analyse(players, plan) {
  const ids = players.map(p => p.id), st = X.buildStats(players, plan);
  const lv = Object.fromEntries(players.map(p => [p.id, p.level || 3]));
  let unpaired = 0, maxPair = 0;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const c = st.P[X.pk(ids[i], ids[j])] || 0;
    if (!c) unpaired++;
    if (c > maxPair) maxPair = c;
  }
  let doubleSits = 0;
  for (let i = 1; i < plan.length; i++) {
    const a = new Set([...plan[i - 1].a, ...plan[i - 1].b]), b = new Set([...plan[i].a, ...plan[i].b]);
    for (const p of ids) if (!a.has(p) && !b.has(p)) doubleSits++;
  }
  let worst = 0;
  for (const p of ids) { let s = 0; for (const g of plan) { if (g.a.includes(p) || g.b.includes(p)) s = 0; else if (++s > worst) worst = s; } }
  let lop = 0, uneven = 0;
  for (const g of plan) {
    const d = Math.abs(g.a.reduce((s, i) => s + lv[i], 0) - g.b.reduce((s, i) => s + lv[i], 0));
    // On levels 1-5. Beginner-Pro called sides 2 levels apart uneven and 3 lopsided; five levels
    // cover the same range in finer steps (4 steps where there were 3), so those become 3 and 4.
    if (d >= 3) uneven++;
    if (d >= 4) lop++;
  }
  const games = ids.map(i => st.gp[i]);
  const top = Math.max(...Object.values(lv)), low = Math.min(...Object.values(lv));
  const facedTop = Object.fromEntries(ids.filter(i => lv[i] !== top).map(i => [i, 0]));
  for (const g of plan) for (const [s, o] of [[g.a, g.b], [g.b, g.a]]) {
    const t = s.filter(x => lv[x] === top).length;
    if (t) for (const x of o) if (x in facedTop) facedTop[x] += t;
  }
  return { unpaired, maxPair, doubleSits, worst, lop, uneven, games, facedTop, lv, top, low, pairs: ids.length * (ids.length - 1) / 2 };
}

// even: the 'Even games' pairing mode from Setup > Matchups. It trades rule 1, even game counts
// and the shared-out top level for matched sides, so those checks loosen and the side checks tighten.
function run(label, n, levels = {}, rounds = 1, games = null, even = false) {
  const players = NAMES.slice(0, n).map(id => ({ id, here: true, offset: 0, level: levels[id] || 3 }));
  const count = games ?? gamesToPairAll(n) * rounds;
  const opts = even ? { even: true } : {};
  const t0 = Date.now();
  const plan = X.planGames(players, [], count, opts);
  const ms = Date.now() - t0;
  const again = X.planGames(players, [], count, opts);
  const r = analyse(players, plan);
  const roomForAll = count * 2 >= r.pairs;   // each game uses two partnerships
  console.log(`${label}: ${count} games, unpaired ${r.unpaired}/${r.pairs}, back-to-back sit-outs ${r.doubleSits}, longest sit-out run ${r.worst}, games each ${Math.min(...r.games)}-${Math.max(...r.games)}, ${ms}ms` +
    (r.top > r.low ? `, uneven sides ${r.uneven} (lopsided ${r.lop}), facing top level ${JSON.stringify(r.facedTop)}` : ''));
  check(plan.length === count, `${label}: planned ${plan.length} games, expected ${count}`);
  check(JSON.stringify(plan) === JSON.stringify(again), `${label}: same input gave a different plan`);
  const spread = even ? 2 : 1;
  check(Math.max(...r.games) - Math.min(...r.games) <= spread, `${label}: game counts differ by more than ${spread}`);
  check(ms < 5000, `${label}: took ${ms}ms to plan, too slow to re-plan on a phone`);
  if (roomForAll) check(r.unpaired <= (even ? 2 : 0), `${label}: ${r.unpaired} partnerships never happen`);
  // Fewer games than the full rotation needs: nobody partners twice until everyone has partnered once.
  else check(r.maxPair <= (even ? 2 : 1), `${label}: a pair partners ${r.maxPair} times while ${r.unpaired} pairs never do`);
  if (n <= 7) check(r.doubleSits === 0, `${label}: someone sits out twice in a row`);
  // From 9 players up, more people sit than can come on: 4 of the n-4 who sat play next,
  // so n-8 of them sit again. That floor is unavoidable, so the planner must not exceed it.
  // Levels buy evener sides with a few extra rests (see README), so the floor is exact only
  // when everyone is the same level; with levels on, allow a small margin over it.
  if (n >= 9) {
    const floor = (count - 1) * (n - 8), slack = r.top > r.low ? Math.ceil(count / 5) : 0;
    check(r.doubleSits <= floor + slack, `${label}: ${r.doubleSits} back-to-back sit-outs, above the ${floor}${slack ? ` (+${slack} allowed for levels)` : ''} unavoidable`);
  }
  // Matched sides narrow the usable foursomes, so 'even' is allowed one extra game in a row on the bench.
  check(r.worst <= Math.max(2, n - 6) + (even ? 1 : 0), `${label}: someone sits out ${r.worst} games in a row`);
  // Sides should be matched: rule 1 forces the two weakest players to partner sooner or later, so a
  // few uneven games are unavoidable, but a blowout like a 4 and a 3 against two 2s should be rare. polish() evens these out without touching partnerships.
  if (r.top > r.low && !even) check(r.lop <= Math.ceil(count / 10), `${label}: ${r.lop} lopsided games (sides four levels apart) in ${count}`);
  // Even games is the point of the mode: never a game four levels apart, and three levels apart
  // only rarely. It used to promise no uneven game at all from 7 players up, and that is what
  // locked the plan: with two players at the top level the only dead-level games are the ones
  // holding both, so they could never partner. Even mode now spends a couple of uneven games to
  // finish the rotation, so this is a budget rather than a ban - the same shape as mix's lopsided
  // budget below it. What must not come back is the lopsided game.
  if (r.top > r.low && even) {
    check(r.lop === 0, `${label}: ${r.lop} lopsided games (sides four levels apart) in ${count}`);
    check(r.uneven <= Math.max(2, Math.ceil(count / 10)), `${label}: ${r.uneven} uneven games (sides three levels apart) in ${count}`);
  }
  // Sharing out the top level is what 'even' trades away: matched sides mean the strongest players
  // face each other, so the weakest may face them rarely or never. Only 'mix' promises this.
  if (r.top > r.low && !even) {
    const f = Object.values(r.facedTop), mean = f.reduce((a, b) => a + b, 0) / f.length;
    if (n <= 7) check(Math.max(...f) - Math.min(...f) <= 1, `${label}: facing the top level is not shared out evenly`);
    for (const [id, v] of Object.entries(r.facedTop)) if (r.lv[id] === r.low && r.low < 3) check(v <= Math.ceil(mean), `${label}: lowest level ${id} faces the top level ${v} times, more than the ${mean.toFixed(1)} average`);
  }
  return r;
}

// Every level mix, run in both pairing modes.
const MIXES = [
  // Levels run 1-5 and everyone not named is at 3. These were the Beginner-Pro mixes (1-4, default 2)
  // moved up one step, which plans the same games: the planner only compares levels with each other.
  ['7 players, one at 4', 7, { Ana: 4 }],
  ['7 players, one at 4, one at 2', 7, { Ana: 4, Gus: 2 }],
  ['7 players, a 5, a 4 and a 2', 7, { Ana: 5, Ben: 4, Gus: 2 }],
  ['6 players, one at 4, one at 2', 6, { Ana: 4, Fay: 2 }],
  ['5 players, one at 4, one at 2', 5, { Ana: 4, Eli: 2 }],
  ['8 players, one at 4, two at 2', 8, { Ana: 4, Gus: 2, Hal: 2 }],
  ['10 players, one at 4, one at 2', 10, { Ana: 4, Jon: 2 }],
  ['10 players, one at 4, one at 2, 14 games', 10, { Ana: 4, Jon: 2 }, 1, 14],
  ['8 players, two at 4, four at 2', 8, { Ana: 4, Ben: 4, Eli: 2, Fay: 2, Gus: 2, Hal: 2 }],
  ['8 players, a 5 and a 4, two at 2', 8, { Ana: 5, Ben: 4, Gus: 2, Hal: 2 }],
  ['10 players, a 5 and a 4, two at 2', 10, { Ana: 5, Ben: 4, Ivy: 2, Jon: 2 }],
  ['10 players, a 5, two at 4, four at 2', 10, { Ana: 5, Ben: 4, Cal: 4, Gus: 2, Hal: 2, Ivy: 2, Jon: 2 }],
  // the full 1-5 range, new with the five-level scale
  ['8 players, a 5 and a 1', 8, { Ana: 5, Hal: 1 }],
  ['9 players, two at 5, two at 1', 9, { Ana: 5, Ben: 5, Hal: 1, Ivy: 1 }],
  ['10 players, every level from 1 to 5', 10, { Ana: 5, Ben: 4, Cal: 4, Ivy: 2, Jon: 1 }],
];

console.log('Without levels');
for (const n of [4, 5, 6, 7, 8]) { run(`${n} players`, n); run(`${n} players, 2 rounds`, n, {}, 2); }
for (const n of [9, 10]) run(`${n} players`, n);
console.log('More players than the booking fits');
run('9 players, 14 games', 9, {}, 1, 14);
run('10 players, 14 games', 10, {}, 1, 14);
run('10 players, 18 games', 10, {}, 1, 18);
console.log('With levels, mixing everyone (the default)');
const mixed = MIXES.map(([label, n, levels, rounds, games]) => run(label, n, levels, rounds, games, false));
console.log('With levels, even games');
MIXES.forEach(([label, n, levels, rounds, games], i) => {
  const r = run(label, n, levels, rounds, games, true);
  // Whatever else it trades, 'even' must never hand out worse matchups than 'mix' does.
  check(r.uneven <= mixed[i].uneven, `${label}: even games gave ${r.uneven} uneven games, worse than mixing everyone (${mixed[i].uneven})`);
});
console.log('Even games with one level present plans the same games as mixing everyone');
for (const n of [6, 8, 10]) {
  const players = NAMES.slice(0, n).map(id => ({ id, here: true, offset: 0, level: 3 }));
  const count = gamesToPairAll(n);
  const a = JSON.stringify(X.planGames(players, [], count, { even: true }));
  const b = JSON.stringify(X.planGames(players, [], count));
  check(a === b, `${n} players, no levels: the pairing mode changed the plan`);
}

// ---------- two courts ----------
// A simulated night: each game lasts 8-16 minutes at random (seeded), so the courts drift out of
// step. Whenever a court frees up, the app re-plans from what has happened and puts the first
// planned game on it, which is what this does, looking as far ahead as the app does.
function night(n, target, levels = {}, even = false, seed = 1) {
  const players = NAMES.slice(0, n).map(id => ({ id, here: true, offset: 0, level: levels[id] || 3 }));
  const rnd = X.mulberry32(seed), opts = even ? { even: true } : {};
  const courts = [null, null], ends = [0, 0], history = [];
  let t = 0, maxMs = 0, clash = 0, waitTwice = 0, worstWait = 0;
  const wait = Object.fromEntries(players.map(p => [p.id, 0]));
  const fill = () => {
    for (let i = 0; i < 2; i++) {
      if (courts[i]) continue;
      const left = target - history.length - courts.filter(Boolean).length;
      if (left <= 0) return;
      const t0 = Date.now();
      const plan = X.planTwoCourts(players, history, courts, Math.min(left, X.twoCourtHorizon(n)), opts);
      maxMs = Math.max(maxMs, Date.now() - t0);
      if (!plan.length) continue;
      const o = courts[1 - i], g = plan[0];
      if (o && [...o.a, ...o.b].some(x => g.a.includes(x) || g.b.includes(x))) clash++;
      courts[i] = { a: g.a, b: g.b, at: t + i / 1000 };
      ends[i] = t + 8 + rnd() * 8;
      // at each game start, count who is still waiting and for how many starts in a row
      const on = new Set(courts.filter(Boolean).flatMap(c => [...c.a, ...c.b]));
      for (const p of players) {
        if (on.has(p.id)) { wait[p.id] = 0; continue; }
        if (++wait[p.id] >= 2) waitTwice++;
        worstWait = Math.max(worstWait, wait[p.id]);
      }
    }
  };
  fill();
  while (history.length < target) {
    const live = [0, 1].filter(i => courts[i]);
    if (!live.length) break;
    const i = live.reduce((a, b) => ends[a] <= ends[b] ? a : b);
    t = ends[i];
    history.push({ a: courts[i].a, b: courts[i].b, court: i + 1 });
    courts[i] = null;
    fill();
  }
  return { history, maxMs, clash, waitTwice, worstWait, players };
}
function runTwo(label, n, target, levels = {}, even = false, seed = 1) {
  const r = night(n, target, levels, even, seed), again = night(n, target, levels, even, seed);
  const a = analyse(r.players, r.history);
  console.log(`${label}: ${r.history.length} games, unpaired ${a.unpaired}/${a.pairs}, partnered at most ${a.maxPair}x, games each ${Math.min(...a.games)}-${Math.max(...a.games)}, longest wait ${r.worstWait} starts, slowest re-plan ${r.maxMs}ms` +
    (a.top > a.low ? `, uneven sides ${a.uneven} (lopsided ${a.lop})` : ''));
  check(r.history.length === target, `${label}: played ${r.history.length} games, expected ${target}`);
  check(r.clash === 0, `${label}: ${r.clash} games used someone still playing on the other court`);
  check(JSON.stringify(r.history) === JSON.stringify(again.history), `${label}: same night gave different games`);
  // Courts finish at different times, so a run of short games on one court can put its players a
  // game ahead. Two apart is the most allowed.
  check(Math.max(...a.games) - Math.min(...a.games) <= 2, `${label}: game counts differ by more than 2`);
  // With 4 players starting each game and 8 on court, a player waits about (n-8)/4 starts between
  // games. Nobody should wait much longer than that.
  const waitCap = Math.max(2, Math.ceil(n / 4) - 1);
  check(r.worstWait <= waitCap, `${label}: someone waited ${r.worstWait} game starts in a row, more than ${waitCap}`);
  // Each court that frees up can only take players who aren't on the other one, so the rotation
  // has less room than on one court: with 9-11 players a few pairs can miss out.
  const roomForAll = target * 2 >= a.pairs;
  if (roomForAll) check(a.unpaired <= 4, `${label}: ${a.unpaired} partnerships never happen`);
  else check(a.maxPair <= 2, `${label}: a pair partners ${a.maxPair} times while ${a.unpaired} pairs never do`);
  // Same promises as one court: 'even' never has a game four levels apart, 'mix' only rarely.
  if (a.top > a.low) {
    if (even) check(a.lop === 0, `${label}: ${a.lop} lopsided games (sides four levels apart)`);
    else check(a.lop <= Math.ceil(target / 10), `${label}: ${a.lop} lopsided games (sides four levels apart) in ${target}`);
  }
  check(r.maxMs < 1500, `${label}: a re-plan took ${r.maxMs}ms, too slow for a phone`);
  return a;
}
console.log('Two courts');
for (const [n, target] of [[9, 18], [10, 23], [11, 28], [12, 33], [12, 20], [14, 22], [16, 24], [20, 24]])
  for (const seed of [1, 2, 3]) runTwo(`${n} players, ${target} games, night ${seed}`, n, target, {}, false, seed);
console.log('Two courts with levels');
const MIXES2 = [
  ['10 players, one at 4, one at 2', 10, 23, { Ana: 4, Jon: 2 }],
  ['12 players, a 5, two at 4, three at 2', 12, 24, { Ana: 5, Ben: 4, Cal: 4, Jon: 2, Kat: 2, Leo: 2 }],
  ['16 players, two at 4, four at 2', 16, 24, { Ana: 4, Ben: 4, Mia: 2, Ned: 2, Ola: 2, Pip: 2 }],
  ['12 players, a 5 and two at 2, 30 games', 12, 30, { Ana: 5, Ben: 2, Cal: 2 }],
  ['16 players, every level from 1 to 5', 16, 24, { Ana: 5, Ben: 5, Cal: 4, Dee: 4, Mia: 2, Ned: 2, Ola: 1, Pip: 1 }],
];
for (const [label, n, target, levels] of MIXES2) {
  runTwo(label, n, target, levels, false);
  runTwo(label + ', even games', n, target, levels, true);
}
console.log('Two courts never change one-court plans');
{
  // planGames without courts:2 must ignore everything two-court; the one-court checks above cover
  // that, and this makes sure the two-court entry point does not leak into a plain call.
  const players = NAMES.slice(0, 8).map(id => ({ id, here: true, offset: 0, level: 3 }));
  const a = JSON.stringify(X.planGames(players, [], 14)), b = JSON.stringify(X.planGames(players, [], 14, { onCourt: ['Ana'] }));
  check(a === b, 'onCourt without courts:2 changed a one-court plan');
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
