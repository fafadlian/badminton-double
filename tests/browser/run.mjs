// Browser checks for the app: one court, two courts on one phone, and two phones sharing live.
// They open index.html at phone size in headless Chrome and drive it like a player would.
//
// One-time setup, from this folder (tests/browser):
//   npm init -y && npm install playwright firebase@13.5.1 && npx playwright install chromium
//   mkdir server && cd server && npm init -y && npm install firebase-server@1.1.0 firebase@8.10.1
// The second install is the database stand-in (db-server.cjs), which needs the older SDK, so it
// lives in its own folder. firebase@13.5.1 above provides the browser SDK files the app loads from
// www.gstatic.com; the checks serve them locally, along with a fake anonymous sign-in.
//
// Run from the repo root:  node tests/browser/run.mjs      (CHROME=/path/to/chrome to use your own)
// Exits with code 1 if any check fails. Screenshots go to tests/browser/shots/.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..');
const SHOTS = path.join(here, 'shots'); mkdirSync(SHOTS, { recursive: true });
const SDK = path.join(here, 'node_modules/firebase/');
const URL = 'http://127.0.0.1:8123/index.html';
// the app's own files, served the way GitHub Pages would
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const web = http.createServer((req, res) => {
  let p = decodeURIComponent(new globalThis.URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p); if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  try { const d = readFileSync(f); res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); } catch (e) { res.writeHead(404); res.end(); }
}).listen(8123, '127.0.0.1');
const db = spawn(process.execPath, [path.join(here, 'db-server.cjs'), '5055'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1000));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const fails = [], errors = [];
const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const watch = (page, name) => { page.on('pageerror', e => errors.push(`${name}: ${e}`)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${name}: ${m.text()}`); }); };

console.log('One court');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage(); watch(page, 'one court');
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('http://127.0.0.1:8123/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload();
  ok(await page.evaluate(() => state.rules.courts === 1 && state.plan.length === 8), 'fresh phone: one court, 8 games for 6 players');
  await page.click('#startplay');
  const g0 = await page.evaluate(() => JSON.stringify(state.plan[0]));
  for (let i = 0; i < 3; i++) await page.click('#score-b');
  for (let i = 0; i < 15; i++) await page.click('#score-a');
  await page.click('#finish');
  ok(await page.evaluate(() => state.history.length === 1 && state.history[0].sa === 15 && !('court' in state.history[0])), 'one-court game saved without a court tag');
  await page.evaluate(() => document.querySelector('#toast .toastbtn')?.click());
  ok(await page.evaluate(g => state.history.length === 0 && JSON.stringify(state.plan[0]) === g && state.cur.sa === 15, g0), 'undo puts the game back');
  await page.click('#clear'); await page.click('#clear');
  ok(await page.evaluate(() => state.cur.sa === 0), 'two-tap reset clears the score');
  await page.click('#swapbtn');
  const [x, y] = await page.evaluate(() => [state.plan[0].a[0], sitting(state.plan[0])[0]]);
  await page.click(`.half .nm[data-id="${x}"]`); await page.click(`.sits .chip[data-id="${y}"]`);
  ok(await page.evaluate(([x, y]) => state.plan[0].a.includes(y) && !state.plan[0].a.includes(x), [x, y]), 'line-up swap with someone sitting out');
  await page.evaluate(() => goTab('setup'));
  const sitter = await page.evaluate(() => sitting(state.plan[0])[0]);
  await page.click(`#roster .tog[data-id="${sitter}"]`);
  ok(await page.evaluate(id => !state.players.find(p => p.id === id).here && !state.plan.some(g => [...g.a, ...g.b].includes(id)), sitter), 'marking someone not here re-plans without them');
  ok(await page.isHidden('#whosec'), 'no two-court players block on one court');
  ok((await page.textContent('#ruleline')).startsWith('1 court'), 'rules line says 1 court');
  await page.click('#reset'); await page.click('#reset');
  ok(await page.evaluate(() => state.history.length === 0 && state.rules.courts === 1), 'reset keeps one court');
  await ctx.close();
}

console.log('Two courts on one phone');
for (const scheme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); watch(page, `two courts ${scheme}`);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
  // twelve players, then switch to two courts through Setup
  await page.evaluate(() => { state = newSession('Ana Ben Cal Dee Eli Fay Gus Hal Ivy Jon Kat Leo'.split(' '), state.rules); save(); render(); goTab('setup'); });
  await page.click('#courts-2');
  ok(await page.evaluate(() => state.rules.courts === 2 && !!state.courts[0] && !!state.courts[1]), `${scheme}: two courts switched on, both courts have a game`);
  ok(await page.evaluate(() => { const [a, b] = state.courts; return ![...a.a, ...a.b].some(x => [...b.a, ...b.b].includes(x)); }), `${scheme}: the two games share nobody`);
  await page.screenshot({ path: `${SHOTS}/setup-${scheme}.png`, fullPage: true });
  await page.click('#startplay');
  ok(await page.isVisible('#ctab-0') && await page.isVisible('#ctab-1'), `${scheme}: court switch shows both courts`);
  ok(await page.isVisible('#whosec'), `${scheme}: players block is shown`);
  await page.screenshot({ path: `${SHOTS}/play-${scheme}.png`, fullPage: true });
  // score court 1 to 15-7 and finish
  for (let i = 0; i < 7; i++) await page.click('#score-b');
  for (let i = 0; i < 15; i++) await page.click('#score-a');
  ok((await page.textContent('#ctab-0')).includes('15–7'), `${scheme}: court 1 tab shows 15–7`);
  const before = await page.evaluate(() => JSON.stringify(state.courts[0]));
  await page.click('#finish');
  const s1 = await page.evaluate(() => ({ h: state.history.length, court: state.history[0].court, c0: state.courts[0], c1: state.courts[1] }));
  ok(s1.h === 1 && s1.court === 1, `${scheme}: game saved with court 1`);
  ok(s1.c0 && JSON.stringify(s1.c0) !== before && s1.c0.sa === 0, `${scheme}: court 1 got its next game straight away`);
  ok(![...s1.c0.a, ...s1.c0.b].some(x => [...s1.c1.a, ...s1.c1.b].includes(x)), `${scheme}: the new game avoids court 2's players`);
  // court 2: switch and score with name taps
  await page.click('#ctab-1');
  const names = await page.$$eval('.half.a .nm', els => els.map(e => e.dataset.id));
  for (let i = 0; i < 15; i++) await page.click(`.half.a .nm[data-id="${names[i % 2]}"]`);
  await page.click('#finish');
  const s2 = await page.evaluate(() => ({ h: state.history.length, cr: state.history[1].cr, court: state.history[1].court }));
  ok(s2.h === 2 && s2.court === 2 && s2.cr && Object.values(s2.cr).reduce((a, b) => a + b, 0) === 15, `${scheme}: court 2 game saved with credits`);
  // undo the last game: it goes back on court 2
  await page.evaluate(() => document.querySelector('#toast .toastbtn')?.click());
  ok(await page.evaluate(() => state.history.length === 1 && state.courts[1].sa === 15), `${scheme}: undo puts game 2 back on court 2 with its score`);
  await page.click('#finish');
  // skip a waiting player
  const w = await page.evaluate(() => waiting()[0]);
  await page.click(`#who .tog[data-id="${w}"]`);
  ok(await page.evaluate(id => state.players.find(p => p.id === id).rest === true && !state.plan.some(g => [...g.a, ...g.b].includes(id)), w), `${scheme}: skipping ${w} takes them out of the plan`);
  await page.click(`#who .tog[data-id="${w}"]`);
  ok(await page.evaluate(id => !state.players.find(p => p.id === id).rest, w), `${scheme}: tapping again brings ${w} back`);
  // the mode is locked while a court has points
  await page.click('#score-a');
  ok(await page.evaluate(() => modeLocked()), `${scheme}: game mode locks while a court is scoring`);
  // no sideways scrolling on any tab
  for (const t of ['play', 'results', 'setup', 'about']) {
    await page.evaluate(t => goTab(t), t);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(wide <= 0, `${scheme}: ${t} tab does not scroll sideways (${wide})`);
    await page.screenshot({ path: `${SHOTS}/${t}2-${scheme}.png`, fullPage: true });
  }
  await ctx.close();
}

console.log('Two phones sharing live');
const FB = { config: { apiKey: 'test-key', authDomain: 'demo-doubles.firebaseapp.com', databaseURL: 'http://127.0.0.1:5055?ns=localhost', projectId: 'demo-doubles', appId: '1:1:web:1' }, emulator: '127.0.0.1:5055' };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = uid => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ user_id: uid, sub: uid, provider_id: 'anonymous', iat: now, exp: now + 3600, aud: 'demo-doubles', iss: 'https://securetoken.google.com/demo-doubles', firebase: { sign_in_provider: 'anonymous', identities: {} } })}.sig`; };
async function until(page, fn, arg, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }
async function phone(name, uid) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(fb => { window.DOUBLES_FIREBASE = fb; }, FB);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/www\.gstatic\.com\/firebasejs\/13\.5\.1\/(firebase-[a-z]+\.js)$/, r => {
    const f = r.request().url().match(/(firebase-[a-z]+\.js)$/)[1];
    r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: readFileSync(SDK + f, 'utf8') });
  });
  await ctx.route(/googleapis\.com/, r => {
    const u = r.request().url();
    const body = u.includes('accounts:signUp') ? { kind: 'identitytoolkit#SignupNewUserResponse', idToken: jwt(uid), refreshToken: 'r-' + uid, expiresIn: '3600', localId: uid }
      : u.includes('accounts:lookup') ? { kind: 'identitytoolkit#GetAccountInfoResponse', users: [{ localId: uid, lastLoginAt: String(Date.now()), createdAt: String(Date.now()) }] }
      : u.includes('token') ? { access_token: jwt(uid), id_token: jwt(uid), refresh_token: 'r-' + uid, expires_in: '3600', user_id: uid } : {};
    r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  const page = await ctx.newPage();
  watch(page, name);
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
  return { ctx, page, name };
}
const A = await phone('A', 'uid-phone-a'), B = await phone('B', 'uid-phone-b');
const pa = A.page, pb = B.page;
// phone A: twelve players on two courts, then share
await pa.evaluate(() => { state = newSession('Ana Ben Cal Dee Eli Fay Gus Hal Ivy Jon Kat Leo'.split(' '), { ...state.rules, courts: 2 }); save(); render(); goTab('setup'); });
await pa.click('#sharestart');
ok(await until(pa, () => !!(sync && sync.ready && document.querySelector('#sharecode'))), 'A: sharing started and shows a code');
const code = await pa.evaluate(() => sync.code);
// anyone with the code can write to the session, so hostile data must be dropped before it reaches the page
ok(await pa.evaluate(() => { const r = fromRemote({ setup: { players: [{ id: '<img src=x onerror=alert(1)>' }, { id: 'Ana' }, { id: 'Ben' }, { id: 'Cal' }, { id: 'Dee' }] }, history: { k: { a: ['Ana', '<b>'], b: ['Cal', 'Dee'], sa: 1, sb: 2 } }, courts: { c0: { a: ['Ana', 'Ben'], b: ['Cal', 'Dee'], sa: 1, sb: 0, log: [{ s: 'a', by: '<i>' }], at: 1 } } });
  return r.players.length === 4 && !r.history.length && r.courts[0].log[0].by === null; }), 'hostile names and games from the database are dropped');
console.log('     code', code);
await pa.screenshot({ path: `${SHOTS}/live-setup-A.png`, fullPage: false });
// wrong code first
await pb.evaluate(() => goTab('setup'));
await pb.click('#joinopen'); await pb.fill('#joincode', 'ZZZZ 2222'); await pb.click('#joingo');
ok(await until(pb, () => /No session with the code/.test(document.querySelector('#live').textContent) && !sync), 'B: an unknown code says so and stops');
// phone B joins with the real code (typed with a space)
await pb.click('#joinopen'); await pb.fill('#joincode', code.slice(0, 4) + ' ' + code.slice(4).toLowerCase()); await pb.click('#joingo');
ok(await until(pb, () => sync && sync.ready && state.players.length === 12 && !!state.courts[0]), 'B: joined and received the session');
const same = async () => {
  const sa = await pa.evaluate(() => JSON.stringify({ h: state.history.map(g => [g.k, g.a, g.b, g.sa, g.sb]), c: state.courts.map(c => c && [c.a, c.b, c.sa, c.sb, c.at]), p: state.players.map(p => [p.id, p.here, !!p.rest]), t: state.target }));
  const sb = await pb.evaluate(() => JSON.stringify({ h: state.history.map(g => [g.k, g.a, g.b, g.sa, g.sb]), c: state.courts.map(c => c && [c.a, c.b, c.sa, c.sb, c.at]), p: state.players.map(p => [p.id, p.here, !!p.rest]), t: state.target }));
  return sa === sb;
};
const settle = async () => { for (let i = 0; i < 50; i++) { if (await same()) return true; await sleep(100); } return false; };
ok(await settle(), 'A and B hold the same session');
ok(await pb.evaluate(() => JSON.stringify(state.plan)) === await pa.evaluate(() => JSON.stringify(state.plan)), 'A and B plan the same games up next');
// joining takes the free court: B gets Court 2 and opens it, and A (on Both) gives Court 2 up
ok(await pb.evaluate(() => sync.score === 1 && viewCourt === 1 && tab === 'play'), 'B takes Court 2 by itself and shows it');
ok(await until(pa, () => Object.keys(sync.devices).length === 2), 'A sees two phones connected');
ok(await until(pa, () => sync.score === 'both' && canScore(0) && !canScore(1)), 'A, on Both, hands Court 2 to B');
ok(await until(pa, () => /picked, so this phone scores Court 1/.test(document.querySelector('#live').textContent)), 'A says it scores Court 1 now');
await pa.click('#startplay').catch(() => {});
await pa.evaluate(() => goTab('play')); await pb.evaluate(() => goTab('play'));
ok(await pb.isVisible('#takecourt') === false, 'B can score Court 2');
await pb.click('#ctab-0');
ok(await pb.isVisible('#takecourt'), 'B sees Court 1 read-only with a take-over button');
await pb.click('#ctab-1');
// live points: A scores court 1, B sees it
for (let i = 0; i < 5; i++) await pa.click('#score-a');
ok(await until(pb, () => state.courts[0] && state.courts[0].sa === 5), 'B sees Court 1 at 5 as A scores it');
ok(await until(pb, () => document.querySelector('#ctab-0').textContent.includes('5–0')), 'B\'s court switch shows 5–0');
await pb.screenshot({ path: `${SHOTS}/live-play-B.png`, fullPage: true });
// both courts finish at the same moment
for (let i = 0; i < 10; i++) await pa.click('#score-a');
for (let i = 0; i < 15; i++) await pb.click('#score-b');
await Promise.all([pa.click('#finish'), pb.click('#finish')]);
ok(await settle(), 'after both courts finish together, A and B agree');
const s = await pa.evaluate(() => ({ h: state.history.length, c: state.courts }));
ok(s.h === 2, 'both games saved once');
ok(s.c[0] && s.c[1] && ![...s.c[0].a, ...s.c[0].b].some(x => [...s.c[1].a, ...s.c[1].b].includes(x)), 'both courts got new games that share nobody');
// both phones take a break for different players at the same moment: both stick
const [w1, w2] = await pa.evaluate(() => waiting().slice(0, 2));
await Promise.all([pa.click(`#who .tog[data-id="${w1}"]`), pb.click(`#who .tog[data-id="${w2}"]`)]);
await settle();
ok(await pa.evaluate(([x, y]) => !!state.players.find(p => p.id === x).rest && !!state.players.find(p => p.id === y).rest, [w1, w2]), `breaks taken on both phones at once both stick (${w1}, ${w2})`);
await pa.click(`#who .tog[data-id="${w1}"]`); await pb.click(`#who .tog[data-id="${w2}"]`); await settle();
// offline: A keeps scoring, B catches up when A is back
await pa.evaluate(() => fb.goOffline(fb.db));
for (let i = 0; i < 3; i++) await pa.click('#score-a');
await sleep(500);
ok(await pb.evaluate(() => state.courts[0].sa === 0), 'B does not see points while A is offline');
ok(await until(pa, () => document.querySelector('.livebar.off') !== null), 'A shows it is offline');
await pa.evaluate(() => fb.goOnline(fb.db));
ok(await until(pb, () => state.courts[0].sa === 3), 'B catches up when A is back online');
// undo the last game on A: back on court 1 (its next game had points, so first reset them)
await pa.click('#clear'); await pa.click('#clear'); await settle();
const lastCourt = await pa.evaluate(() => state.history[state.history.length - 1].court);
await pa.evaluate(c => { viewCourt = c - 1; render(); }, lastCourt);
const undoOk = await pa.evaluate(() => { const g = state.history[state.history.length - 1], c = state.courts[g.court - 1]; return !c || !(c.sa || c.sb); });
if (undoOk) {
  await pa.evaluate(() => { goTab('results'); document.querySelector('#fold-games').open = true; });
  await pa.click('#gamelist button[data-act="undo"]');
  ok(await until(pb, () => state.history.length === 1), 'undo on A reaches B');
  ok(await settle(), 'A and B agree after the undo');
}
await pa.evaluate(() => goTab('play'));
// reload B: it carries on sharing
await pb.reload();
ok(await until(pb, () => sync && sync.ready && sync.code), 'B carries on sharing after a reload');
await pa.click('#ctab-0');
for (let i = 0; i < 2; i++) await pa.click('#score-b');
ok(await settle(), 'A and B agree after B reloads');
// end for everyone
await pa.evaluate(() => goTab('setup'));
await pa.click('#shareend'); await pa.click('#shareend');
ok(await until(pb, () => !sync), 'ending on A stops sharing on B');
ok(await pb.evaluate(() => state.history.length > 0), 'B keeps its games');
await browser.close(); web.close(); db.kill();
console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'no page errors');
console.log(fails.length ? `\n${fails.length} check(s) failed` : '\nAll browser checks passed');
process.exit(fails.length || errors.length ? 1 : 0);
