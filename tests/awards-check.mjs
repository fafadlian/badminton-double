// Checks the end-of-night awards over thousands of simulated nights, 4 to 20 players:
// everyone who played gets exactly one award, no title is given twice (Dream Team goes to exactly
// one pair, who partnered), at most one 'The Regular', no award text shows undefined or NaN, and
// every award has its line saying what the title means.
// Games are random foursomes with points played one by one (so point order and credits are saved
// like the app saves them), and some nights have no point order, like games saved before it was.
// Run: node tests/awards-check.mjs [nights]
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/g)[0].slice(8, -9);
const body = script.slice(0, script.indexOf('function start(data){'));
const el = () => ({ set innerHTML(v) {}, get innerHTML() { return ''; }, addEventListener() {}, setAttribute() {}, removeAttribute() {}, hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {} } });
const env = `const document={querySelector:()=>(${el})(),querySelectorAll:()=>[],addEventListener(){},documentElement:{dataset:{}}};
const window={addEventListener(){}};const localStorage={getItem(){return null},setItem(){},removeItem(){}};
const navigator={};const location={hash:'',protocol:'http:',hostname:'x'};const history={pushState(){},replaceState(){}};const setInterval=()=>0;`;
const X = {};
new Function('X', env + body + ';X.archetypes=archetypes;X.shareText=shareText;X.tags=TAGS;X.set=s=>{state=s};X.rules=sanitizeRules;')(X);

const NAMES = 'Ana Ben Cal Dee Eli Fay Gus Hal Ivy Jon Kat Leo Mia Ned Ola Pip Quin Ray Sam Tia'.split(' ');
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (a, k) => { const c = a.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c.slice(0, k); };
function game(a, b, lv, to, withQ) {
  // points one by one; the stronger side wins a few more of them
  const p = Math.min(0.75, Math.max(0.25, 0.5 + 0.05 * (lv[a[0]] + lv[a[1]] - lv[b[0]] - lv[b[1]])));
  let sa = 0, sb = 0, q = ''; const cr = {};
  const cap = to + 5, done = () => (Math.max(sa, sb) >= to && Math.abs(sa - sb) >= 2) || Math.max(sa, sb) >= cap;
  while (!done()) { const s = rnd() < p ? 'a' : 'b'; if (s === 'a') sa++; else sb++; q += s; if (rnd() < 0.6) { const by = (s === 'a' ? a : b)[Math.floor(rnd() * 2)]; cr[by] = (cr[by] || 0) + 1; } }
  const g = { a, b, sa, sb, t: 0, to };
  if (withQ) { g.q = q; if (Object.keys(cr).length) g.cr = cr; }
  return g;
}
const nights = +process.argv[2] || 3000, titles = {}, fails = [];
let regulars = 0;
for (let night = 0; night < nights; night++) {
  const n = 4 + (night % 17), ids = NAMES.slice(0, n), lv = Object.fromEntries(ids.map(id => [id, 1 + Math.floor(rnd() * 5)]));
  if (night % 5 === 0) ids.forEach(id => lv[id] = 3); // some nights everyone at the same level
  const games = Math.max(2, Math.round(n * (0.8 + rnd() * 1.2))), to = [11, 15, 21][night % 3], withQ = night % 4 !== 0;
  const history = [];
  for (let i = 0; i < games; i++) { const f = pick(ids, 4); history.push(game([f[0], f[1]], [f[2], f[3]], lv, to, withQ)); }
  X.set({ players: ids.map(id => ({ id, here: true, offset: 0, level: lv[id] })), history, plan: [], cur: { sa: 0, sb: 0, log: [] }, courts: [null, null], target: games, rules: X.rules({ courts: n >= 9 ? 2 : 1, target: to }) });
  const list = X.archetypes(), played = new Set(history.flatMap(g => [...g.a, ...g.b]));
  const where = `night ${night} (${n} players, ${games} games)`;
  if (list.length !== played.size || list.some(c => !played.has(c.id)) || new Set(list.map(c => c.id)).size !== list.length) fails.push(`${where}: not exactly one award each`);
  const by = {}; list.forEach(c => (by[c.title] = by[c.title] || []).push(c.id));
  for (const [t, who] of Object.entries(by)) {
    titles[t] = (titles[t] || 0) + 1;
    if (t === 'Dream Team') {
      if (who.length !== 2 || !history.some(g => [g.a, g.b].some(s => s.includes(who[0]) && s.includes(who[1])))) fails.push(`${where}: Dream Team went to ${who.join(', ')}`);
    } else if (t === 'The Regular') { regulars++; if (who.length > 1) fails.push(`${where}: ${who.length} players got The Regular`); }
    else if (who.length > 1) fails.push(`${where}: ${t} given ${who.length} times`);
  }
  for (const c of list) if (/undefined|NaN|null/.test(c.why || '')) fails.push(`${where}: ${c.title} reads "${c.why}"`);
  for (const c of list) if (!X.tags[c.key]) fails.push(`${where}: ${c.title} has no line saying what it means (TAGS.${c.key})`);
  const txt = X.shareText(); if (!txt || /undefined|NaN/.test(txt)) fails.push(`${where}: the group chat recap is broken`);
}
console.log(`${nights} nights, 4-20 players. Nights with each award:`);
Object.entries(titles).sort((a, b) => b[1] - a[1]).forEach(([t, k]) => console.log(`  ${t.padEnd(26)} ${k}`));
console.log(`'The Regular' given on ${regulars} nights`);
fails.slice(0, 15).forEach(f => console.log('  FAIL', f));
console.log(fails.length ? `\n${fails.length} problem(s)` : '\nAll award checks passed');
process.exit(fails.length ? 1 : 0);
