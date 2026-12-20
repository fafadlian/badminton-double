# Badminton Doubles

A phone web app that plans and scores a night of badminton doubles for 4–10 players on one court, or 9–20 on two, then sums it up with standings, stats and awards. It is used live at the court, by one scorer on one phone, or one phone per court sharing the session through Firebase. Hosted on GitHub Pages from this repo.

## Hard constraints

- **One file, no server of our own.** The whole app is `index.html`: markup, CSS and JavaScript. No build step, no framework, no accounts. The one backend is optional: live sharing uses the group's own Firebase Realtime Database (`FIREBASE_CONFIG` in `index.html`, rules in `database.rules.json`), and the SDK is only loaded when a phone shares or joins. Everything else must keep working with sharing never set up.
- **Offline first.** `sw.js` caches the app (network first, cache fallback), the Firebase SDK included. Scores live in the browser's `localStorage`; while sharing, each phone still keeps its full copy there and the database is a mirror.
- **Phone first.** Design for 390 px wide, one-handed, in light and dark mode. Tap targets at least 44 px. No horizontal page scroll; wide tables scroll inside `.tablebox`.
- **No form submission.** The app also runs inside a sandboxed frame (the Claude viewer) where `<form>` submit events are blocked. Buttons must use `type="button"` with a `data-act` handler. Never rely on `submit`.
- **No hash navigation.** The viewer refuses `location.hash` changes (`Not allowed to navigate top frame to data URL`) and `hashchange` may never fire, so a bare `<a href="#play">` does nothing. Tabs switch through a click handler calling `goTab`/`showTab`; the hash is only kept in step with `history.pushState` for deep links and the back button.
- **No `alert`, `confirm` or `prompt`.** Confirm in the page itself (two-tap buttons, inline cards).
- **External resources:** Google Fonts (Barlow, Barlow Condensed) with system fallbacks, and the Firebase SDK from `www.gstatic.com/firebasejs/` when sharing live.

## How index.html is organised

All behaviour is in one inline `<script>`, in this order:

1. **Planner**: `mulberry32`, `buildStats`, `planGames(players, history, count, opts)`, `planTwoCourts(players, history, courts, count, opts)`, `twoCourtHorizon(n)`. Deterministic (seeded), so the same players, levels and history always give the same plan.
2. **State**: `KEY` for localStorage, `DEFAULT_NAMES`, `initial()`, `newSession()`. Then **two courts**: `twoC()`, `plan2()`, `fillCourts()` (put the next planned game on each free court), `replan2()`, `waiting()`.
3. **Game mode**: `DEFAULT_RULES`, `PRESETS`, `regularWin`, `validScore`, the per-game timer, `rulesLine` and `rulesSentence`.
4. **Levels**: `LEVELS`, `levelNote()`.
5. **Session planner**: pace (seconds per point, learned from finish times), minutes per game, games that fit.
6. **Tabs**: `showTab`, `route`, `goTab` (hash routing: `#play`, `#results`, `#setup`, `#about`).
7. **Render functions**: one per section (`renderCourt` → `courtCard`/`renderCourts2`, `renderWho`, `renderStandings`, `renderStats`, `renderChars` for awards, `renderPairs`, `renderRoster`, `renderCourtsSet`, `renderLive`, `renderMode`, `renderMatch`, `renderSession`, `renderBackup`, `renderAbout`...). `render()` calls them all. Sections are written through `out('#id').innerHTML=`, which skips a write when the HTML is unchanged: see the decision on lost taps below.
8. **Live sharing**: `FIREBASE_CONFIG`, `loadFirebase`, the converters to and from the database shape (`setupFb`, `courtFb`, `histFb`, `fromRemote`), `syncPush` (local change → database), `onRemote`/`applyRemote` (database → local), `autoFill`, `startSharing`/`stopSharing`, `renderLive`.
9. **Actions**: one delegated `click` listener switching on `data-act`, plus `change` (level selects, file import) and `keydown` (Enter in the player editor). Court buttons carry `data-court` on two courts; `actOn(b)` finds the game a button acts on.

### State shape (saved in localStorage and in exported files)

```js
state = {
  players: [{ id, here, offset, level, rest }], // level 1 (lowest) … 5 (highest), default 3; rest true = taking a break (two courts)
  history: [{ a:[id,id], b:[id,id], sa, sb, t, to, dz, timed, cr, court, q, k }], // finished games
  //   t finish time (ms), to points-to-win, dz false if deuce was off, timed true if ended by the time limit,
  //   cr { id: points won personally } when the scorer tapped names, court 1|2 on two courts,
  //   q the order the points were won in, 'a'/'b' per point (kept only if it adds up to the score: okQ),
  //   k the game's database key while sharing (left out of exports)
  plan: [{ a, b }],                          // one court: games still to play, plan[0] on court
                                             // two courts: only the games after the ones on court
  cur: { sa, sb, log:[{ s:'a'|'b', by:id|null }], start },  // one court: the game on court
  courts: [court|null, court|null],          // two courts: { a, b, sa, sb, log, start, at } per court, null when free
  target,                                    // total games planned
  clockStart, date: 'YYYY-MM-DD', started,
  rules: { target, deuce:'none'|'cap'|'nocap', cap, limit, timeUp:'golden'|'draw', sessionMin, warmup, rounds,
           pairing:'mix'|'even',             // what the planner puts first when levels differ
           courts:1|2, scale:5 }       // scale marks levels 1-5; without it (saved before) levels reset to 3
}
```

Export format: `{ app:'thursday-doubles', v:6, date, players, history, target, rules }`. `parseSession` validates everything before `applySession` replaces the current session. `v` is written but never read: older files still import because `sanitizeRules` fills in anything missing, so a v4 file simply comes back as `pairing:'mix'`. Levels are the exception: a file, saved session or shared session whose rules have no `scale:5` (`oldScale`) was on Beginner–Pro, and every level in it comes back as 3.

## Planner rules, in priority order

1. Everyone partners everyone once (`unc * 1000`).
2. Nobody sits out twice in a row. Unavoidable from 8 players up: with 8 the group splits in half and rule 1 wins, and from 9 up only four of the `n-4` people sitting can come on, so `n-8` of them sit again every game. The planner holds that floor exactly at 9 and 10.
3. Game counts stay within one of each other.
4. Partnerships and opponents don't repeat more than needed.
5. **Levels:** games against the top level present are shared out evenly, the lowest level never faces them more than anyone else, and the two sides of a game are matched so their levels add up to about the same (no 4 and 3 against two 2s). Off when everyone is at the same level. Implemented as extra restarts that lean towards spreading the top level, plus `polish()`, which swaps opponents between two games (partnerships and game counts unchanged) when that scores better.
6. **Pairing mode (`rules.pairing`, Setup → Matchups).** `'mix'`, the default, is the order above. `'even'` puts rule 5's matched sides first instead: `unc` drops from 1000 to 200, balance is scored in the greedy candidate cost and the restart score as well as in `polish()`, and it is scored with a **deadband** — `gap2` returns `max(0, |diff| - 1)²` in `'even'` mode, so a one-level gap is free, with the weight at 18 instead of 4. The deadband is load-bearing, not a tweak: see the decision below. It does nothing when everyone is at the same level. What it trades away is measured, not guessed.
7. **Restart budget:** each restart costs `count × C(n,4)` pairings, so 4–8 players keep the full 300 restarts (their plans are unchanged) and 9–10 scale down to hold a re-plan near 700 ms. With levels the budget doubles and, above 8 players, 60% of it goes to the level-aware half.

When levels or attendance change, `replan()` keeps the game on court (once play has started) and re-plans the rest.

### Two courts

`planGames(..., {courts:2, onCourt})` adds three things and changes nothing on one court (the one-court plans were checked identical against the old planner over 42 setups):

- **No clashes.** The first planned game avoids `onCourt` (whoever is on the other court), and each later game avoids the one before it, because the courts take turns.
- **Waiting.** `wt` counts how many games in a row each player has been out of. Coming straight off court is 1 and free; leaving a free player out at 2 or more costs `8 × (wt − 1)²`. Counted back four games at most, so a late arrival or someone back from a break comes on soon without jumping the whole queue.
- **Matched sides in the build.** On two courts only the first planned game is ever played (the plan is redone each time a court frees up), so side balance is scored while building, in both pairing modes, not only in `polish()`.

`planTwoCourts` puts the games on court at the end of history (they count as played) and assumes the court that went on first frees first. The app re-plans whenever a court finishes and puts `plan[0]` on it. It plans `twoCourtHorizon(n)` games ahead: 20 up to 12 players, 12 above.

## Decisions already made (don't reopen without asking)

- **Levels run 1–5 (2026-12-20), replacing Beginner–Pro.** Old levels were reset to 3 rather than mapped, at the group's choice. The planner only compares levels with each other, so the old test mixes moved up one step (Beginner 1→2 … Pro 4→5) plan exactly the same games. Five levels cover the range in finer steps, so the tests now call sides 3 apart uneven and 4 apart lopsided (were 2 and 3). `'even'` scales the side gap by ¾ before its deadband (`gap2`), which keeps its old trade in real terms: unscaled, it lost 18 partnerships over 16 level mixes; scaled, 8, with no night over its budget. `'mix'` stays unscaled: its balance is scored in `polish()` and the two-court build, and unscaled gave 3 lopsided games where scaled gave 5, with no partnerships lost either way.
- **Levels** only decide who plays the strongest players and who faces whom. They never change who partners whom — except in the `'even'` pairing mode, which is the one place that trade is on offer, and the card says so before the group picks it.
- **Even sides are scored in `polish()` only.** Swapping opponents there cannot change a partnership or a game count, so it is free. Scoring side balance while building the plan instead does trade rule 1 away: measured over ten level mixes, a weight of 4 left 5 partnerships unplayed, 8 left 11 and 20 left 28. Polish-only at weight 4 cuts lopsided games (sides three levels apart) from 19 to 3 in 134 games and costs nothing. Raising it past 4 buys one more game for 20 extra back-to-back sit-outs, so don't.
- **A few uneven games are unavoidable.** Rule 1 makes the two weakest players partner sooner or later, and their opponents can only be so weak.
- **`'even'` ignores a one-level gap, and must keep doing so (2026-11-14).** Insisting on a dead-level game is what locked the planner up. With exactly two players at the top level, the only balanced games either can be in are the ones holding **both**, on opposite sides — so they can never partner, and whenever one plays the other does too. A real night showed it at its worst: 8 players, 2 Intermediates, 17 games, and the two Intermediates played the same 8 games on opposite sides every time, never partnered, and their records came out exact mirrors (7–1 and 1–7). Every beginner who partnered one went 7–1; every beginner who partnered the other went 1–7. The fix is the deadband plus the weight rise from 8 to 18, which keeps a three-level gap costing the same 72 while a two-level gap lands at 18 — **under the 24 it costs to replay two partnerships**, which is the whole point: at weight 8 a two-level gap cost 32, so the planner always preferred repeating a pair, forever. Measured over the 12 level mixes plus that real night: partnerships lost fall from 12 to 6, uneven games rise from 3 to 9 (`'mix'` gives 26), lopsided stays at **0**. Keeping the weight at 8 with the deadband is **wrong** — it halves the deterrent on a three-level gap and a lopsided game comes back. Don't raise it past 18 either: at 22 someone sat out 4 games in a row at 8 players, past what the tests allow.
- **`unc` is not in the greedy candidate cost, only in the plan score.** That is why `'even'` lost partnerships: the build has no way to see the 200 it would save, only the balance penalty it would pay, and `part` (the repeat penalty) only ever rises for *other* pairs. The rotation completes in `'mix'` by gradient, not by rule. If a future change needs the build to know about missing partnerships, that is the place to look — but it affects both modes, so measure it.
- **Dropping rule 1 for even games was tried as a default and rejected (2026-11-09), then shipped as a toggle (2026-11-10).** Softening `unc*1000` to 200 and scoring side balance during the build does make games even: over the 12 level mixes in the tests, uneven games fall from 25 to 3 in 171 games and lopsided ones from 4 to 0. The costs are real and were measured twice: 1-2 partnerships a night never happen, game counts drift to a spread of 2 (raising `imb*imb*15` four-fold did not fix it), someone can sit one more game in a row, and the group stratifies — with a Pro and an Advanced among 10, the Pro's side faces the second-strongest six times and the two Beginners **zero**. A night where the weakest and strongest never meet is not something a group should get by accident, so this is `rules.pairing` on Setup → Matchups and not the default, with its costs written on the card. Don't make `'even'` the default, and don't quietly widen what it trades: the few uneven games left in `'mix'` are the price of the full rotation, not a bug.
- **Even sides change who faces the top level.** Matching the sides means the strongest two players meet each other more often, so "shared out evenly" now holds among players of similar level rather than across everyone. The lowest level still faces the top least, which is the part that matters. Levels also buy this with a few extra back-to-back rests, so the sit-out floor in the tests is exact only when levels are off.
- **Two courts need 9 players (2026-12-20).** With 8, every game is the four who just came off, so the same two foursomes swap courts all night. Up to 20: above that a re-plan gets slow on a phone.
- **Two-court weights (2026-12-20), measured with `tests/planner-check.mjs`'s simulated nights (random 8–16 minute games).** A wait weight of 25 made waiting win outright: players who waited together went on together, and with 12 players 26 of 66 pairs never partnered while others partnered three times. Weight 8 with repeat partnerships costing 3× (`partM`) gives, with 12 players over 33 games, every pair once and nobody waiting more than 2 game starts. 16 players: 48 new pairs in 24 games, none twice, longest wait 3. 20 players: 39 new pairs, a few twice, longest wait 4. Raising game-count fairness (`fair ×2, ×3`) did not fix the occasional 2-game spread with 9–10 players and cost partnerships, so the tests allow a spread of 2 on two courts.
- **Pair look-ups are number tables.** The inner loop used to build `'a|b'` strings millions of times; `Pm`/`Om` are flat arrays indexed by position in `active`. Same numbers, same plans, about six times faster (10 players with levels: 3.2 s → 0.5 s), which is what makes 20 players on two courts possible.
- **Live sharing: what goes where (2026-12-20).** The plan is never stored in the database: the planner is deterministic, so each phone works out "up next" from the same session. Points are plain writes to `courts/cN` (only the phone scoring a court writes its points; a transaction per point queued up retries and dropped points when taps came fast). Putting a different game on a court (a claim, a line-up change, an undo) is a transaction on `courts` that fails if anyone in it is on the other court or the court changed since this phone last saw it; the phone then re-plans and tries again. Players and settings are written per field and per player (`setup/players/3`), so two phones changing different players at once both keep their change. Finished games are pushed with their court freed in the same update; never split those, or the finished game can sit on court with its final score and be saved again (tried: a simulated night ran to hundreds of games). The claim that follows also accepts the court still holding the game this phone just finished (`sync.freed`), because the database can apply the freeing write after the transaction first reads the court; against the test database that turned five claims a night into one. A phone only fills and scores the courts it is set to score. **Both** gives way: it covers every court no other connected phone has picked for itself (`canScore`, `takenElsewhere`), and a joining phone takes the first free court, Court 2 first, and opens it. Joining used to start on Neither, and a real first try stalled there: both courts read-only, with only a toast saying why.
- **Live sharing: lost taps (2026-12-20).** The other phone's points arrive all the time. Rewriting this phone's court between finger-down and finger-up swallowed the tap, so sections are written through `out()`, which skips unchanged HTML, and on two courts the court switch and the court itself are separate containers. Changes made on this phone that haven't gone up yet are sent before an incoming snapshot is applied (`flushRemote`), or the older snapshot would wipe them.
- **A whole night has been simulated (2026-12-20):** two phones, 14 players, one court each, scored point by point at different speeds with a break taken and ended, 20 games. Both phones ended holding the same games. The script is not in the repo (it lives with the session's tools), but `tests/browser/run.mjs` covers the same paths.
- **Live sharing was tested against a stand-in, not real Firebase.** `tests/browser/` runs the real Firebase SDK against `firebase-server` (an open-source re-implementation of the database protocol that also enforces `database.rules.json`) with a faked anonymous sign-in. Check a real project once before relying on it at the court.
- **No Elo, no head start, no in-night learning of ratings.** All were explored in simulation and judged over-engineered for this group.
- **Standings** rank by win % (a draw counts as half), then points won %, then point difference per game.
- **Terms:** P, W, D, L, PF, PA, PD, Win %, Pts won %, Own pts, Own share, Deuce W–L, Max score, Golden point, Total games, Awards. Use these words in UI copy.
- **Awards** are rule-based (no AI). One award per player, no award given twice, except **Dream Team**, which goes to both partners of the best pair (a candidate with `ids`; the three best pairs are candidates so one partner holding a bigger award doesn't block it). Ten awards were added on 2026-12-20 for bigger two-court nights: Kingmaker, Dream Team, Nemesis, Revenge, Comeback Kid, Front Runner and Hot Streak (these three read `q`), Underdog (levels), Demolition, Heartbreaker. **The Finisher** needs 60% or more of the points tapped to a player on their side, over 3+ games and 10+ points (2026-12-20); before, it went to the top two by Own share with no floor, scored 76, and a simulated night gave it for 38%. Seven more fallbacks (`collector`, `steady`, `team`, `spar`, `early`, `owl`, `courtreg`, scored 4.5 down to 1.5) were needed because with 16–20 players the six below ran out and up to four players got The Regular. `node tests/awards-check.mjs` checks 3,000 simulated nights of 4–20 players: one award each, no title twice, Dream Team only to a pair who partnered, The Regular at most once (it now never comes up), and no award text reading undefined or NaN. Before that: Every candidate carries a `key`, and the greedy pass in `archetypes()` skips a candidate whose player or whose key is already taken, so the keys are what keep titles unique. Six low-scoring fallbacks (`social`, `opener`, `closer`, `utility`, `workhorse`, `grafter`, scored 10 down to 5, far below the ~47 floor of a real award) are keyed the same way, so a quiet night hands out six distinct leftovers rather than one repeated. `'The Regular'` is the last resort after those and is the one title with no key: with 10 players it can still be reached, but at most by one player, because three real keys (`pts`, `lungs`, `wall`) always have candidates. Checked over 6,600 simulated nights at 8-10 players: no repeated title, never more than one `The Regular`.

## Conventions

- Colours come from CSS tokens on `:root`, redefined for dark mode under `prefers-color-scheme` and `[data-theme]`. No literal colours in component rules.
- UI copy: plain, short, active voice. Name things the way players say them.
- Keep the Claude-viewer compatibility rules above (no submit, no dialogs, no hash navigation, no downloads by link outside `saveFile`).

## Checking changes

- `node tests/planner-check.mjs` checks the planner for 4–10 players, with and without levels, and runs every level mix in **both pairing modes**: every partnership happens when the games fit, game counts are even, no back-to-back sit-outs (up to 7 players) and no more than the unavoidable floor (9–10), nobody sits out more than `n-6` games in a row, the top level is shared out evenly, planning stays under 5 s, and the plan is deterministic. When fewer games are planned than the full rotation needs, it checks no pair partners twice before every pair has partnered once. In `'even'` mode it loosens exactly what that mode trades (up to 2 partnerships missed, game counts 2 apart, one extra game on the bench, no shared-out top level) and tightens what it promises: no lopsided game at all, uneven games within a budget of `max(2, count/10)`, and never worse matchups than `'mix'` gave the same night. That budget was a flat ban until 2026-11-14; it is a budget now because banning uneven games is what locked the plan (see the decision above), so don't turn it back into `uneven === 0`. It also checks that with one level present both modes plan the same games. Run it after any planner change.
- For UI changes, check at 390 px wide in light and dark mode, and check that the page never scrolls sideways.
- `node tests/awards-check.mjs` after any change to awards or `shareText` (see the awards decision above).
- `node tests/browser/run.mjs` (setup steps at the top of the file) drives the app in headless Chrome: one court, two courts in light and dark with no sideways scroll, and two phones sharing live (joining, live points, both courts finishing at once, breaks taken on both phones at once, a phone going offline and catching up, undo, reload, ending). Run it after any change to scoring, two courts or sharing.
- The planner checks now also simulate two-court nights for 9–20 players: no clashes, game counts within 2, nobody waiting more than `max(2, ceil(n/4) − 1)` game starts, at most 4 pairs missed when the games fit, nobody partnering twice too soon, and each re-plan under 1.5 s.

## Ideas on the roadmap

1. ~~Two courts, one phone~~ (done, 2026-12-20, as a rolling plan rather than rounds: no court waits for the other).
2. **Two phones without a backend:** share the plan by export and import at the start, then merge results at the end. Still open, for groups who don't want a Firebase project.
3. ~~Live sync between phones~~ (done, 2026-12-20: Firebase Realtime Database with a join code).
4. **Live sharing on one court**, so others can follow the score: the sync layer only maps `state.courts`, so one court would need `cur`/`plan[0]` mapped too.

## Privacy

Session exports contain real names and results. Don't commit them. The `Claude outputs/` folder holds past analysis files and real session data and should stay out of the repo (add it to `.gitignore`).
