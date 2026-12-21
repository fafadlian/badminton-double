# Badminton Doubles

A badminton doubles scorekeeper for 4 to 10 players sharing one court, or 9 to 20 on two courts. It plans who plays with whom so that everyone partners everyone, keeps score from one phone (or one phone per court, live), and turns the night's results into standings, stats and an award for each player.

It is a single HTML file with no server, account or install. Open it in a phone browser, or add it to your home screen. Scoring each court on its own phone uses a free Firebase database that you set up once ([Live sharing](#live-sharing)); everything else works without it.

<p>
  <img src="docs/court.png" alt="Game in progress: the court with four players, the score 10–8, and the next games in the queue" width="260">
  <img src="docs/standings.png" alt="Standings table ranked by win rate, then share of points won" width="260">
  <img src="docs/characters.png" alt="Awards: a fun title for each player, such as The Final Boss and Giant Killer" width="260">
  <img src="docs/game-mode.png" alt="Game mode settings and the session planner estimating how many games fit" width="260">
</p>

<sub>Screenshots use made-up names and scores.</sub>

## Four tabs

| Tab | What's on it |
|---|---|
| **Play** | The court, the score, the game timer and who's up next. Nothing else, so you never scroll while scoring. On two courts, a switch between the courts and a list of who's where. |
| **Results** | Standings, awards and highlights, with per-player stats, partners and every game folded away underneath. |
| **Setup** | Players, courts, live sharing, matchups, game mode, the session planner, export and import, and reset. A new session starts here and ends with **Start playing**. |
| **About** | What the app is, how to use it, and what the numbers and awards mean. |

The top of every tab shows the day and date of the session, taken from when you start playing, and the rules line under the title is a shortcut to Setup.

## What it does

- **Partner rotation.** Plans the games so every pair partners at least once, games are shared out evenly, and nobody sits out more than they have to.
- **Two courts.** Two games at once for 9 to 20 players. Each time a court finishes, its next game is picked from the players who aren't on the other court, so whoever has waited longest goes on. See [Two courts](#two-courts).
- **Breaks.** On two courts, tap a name under **Players** on the Play tab and they're left out of the next games until you tap them again.
- **Live sharing.** Score each court on its own phone. Every point shows on every phone as it happens, and it keeps working through patchy signal. See [Live sharing](#live-sharing).
- **Levels.** Each player has a level from 1 to 5, with 5 the strongest. The planner shares out games against the top level evenly, so the weakest player doesn't keep getting the strongest opponents.
- **Matchups.** Choose what comes first when levels differ: **Mix everyone** (the default) or **Even games**. Each says what it costs before you pick it.
- **Late arrivals and early leavers.** Mark someone as here or not here and the remaining games are re-planned. The game on court stays as it is unless someone in it leaves.
- **Scoring from one phone.** Tap a player's name to give their side the point and credit that player, or tap a side's score when nobody in particular earned it. **Undo last point** takes back the last tap. Scores follow the game mode you pick, so a game can't be finished on an impossible score.
- **Safety nets.** After **Finish**, an **Undo** button appears for a few seconds. **Reset to 0–0** needs two taps. The game mode is locked while a game is in progress.
- **Game modes.** Points to win, deuce with or without a max score, and an optional time limit per game where a tied score is either a draw or goes to golden point (next point wins).
- **Session planner.** Estimates how long a game takes and how many fit in your booking. When they don't fit, it suggests a lower score, a time limit, or fewer games.
- **Standings.** A league table with P, W, D, L, PF (points for), PA (points against) and PD (point difference), ranked by win %, then by **points won %**, the share of all points played that your side won.
- **Stats.** PF, PA and PD per game, deuce W–L, own points (points a player won personally, tapped on their name), a form chart for each player, and a breakdown of how each player does with each partner and against each opponent.
- **Awards.** One award per player, earned from the night's results.
- **Partners grid.** Shows which pairs have played together, which are coming up, and which won't fit in the games planned.
- **Results list** with undo for the last game.
- **Copy for group chat.** Copies the standings and awards as text, ready to paste.
- **Session clock** for your booking, with a warm-up countdown and the time left per remaining game.
- **Export and import.** Save a session as a `.json` file to keep it or open it on another phone, or copy and paste it as text.
- Works offline once it has been opened online, and follows the phone's light or dark mode.

## Levels

Set each player's level on **Setup → Players**, from 1 to 5 with 5 the strongest. It can be the player's own view or the group's, and it only needs to be right relative to whoever is playing that night. Everyone starts at 3.

Levels used to be Beginner, Intermediate, Advanced and Pro. Sessions and files saved with those come back with everyone at 3, so set the levels again once.

Levels never change who partners whom: everyone still partners everyone, game counts stay even, and nobody sits out twice in a row (with up to 7 players). They only decide who plays against the strongest players:

- Games against the top level are shared out evenly. With one top-level player among 7, everyone faces them exactly twice.
- The lowest level never faces the top level more than anyone else.
- The two sides of each game are matched so they add up to about the same level, so you rarely get a 4 and a 3 against two 2s.
- If everyone is at the same level, the rule switches off and the plan is the same as before.

Because everyone still partners everyone, the two weakest players do partner each other at some point, and whoever they face will be stronger. A few uneven games are the price of the full rotation; the planner keeps them to a minimum.

Change a level at any time and the games after the one on court are re-planned. Before **Start playing**, the first game can change too. Levels are kept when you reset the session and are saved in exported files.

### Matchups: mix everyone, or even games

**Setup → Matchups** decides what the planner puts first when levels differ. It makes no difference if everyone is at the same level.

| | Mix everyone (default) | Even games |
|---|---|---|
| Every pair partners at least once | Yes | Usually, but a pair or two can miss out |
| Games each | Within 1 of each other | Within 2 |
| Sides matched by level | Mostly; a few uneven games are left | Close in every game; sides can be a level or two apart, rarely three, never four |
| Games against the strongest shared out | Yes | No: the strong players face each other more than they otherwise would |

**Mix everyone** is the default because a night where the weakest and the strongest never meet isn't what most social groups turn up for. **Even games** is the right choice for a competitive group that wants close games and doesn't mind the night splitting into a stronger and a weaker half.

Even games allows a gap of a level or two between the sides, and three now and then. That slack is deliberate. Insisting on a dead-level game backs the planner into a corner when only two players share the top level: the only balanced games either of them can be in are the ones holding **both**, on opposite sides, so they can never partner and are permanent opponents. The slack is what lets the rotation finish.

Changing this re-plans the games after the one on court, so you can switch mid-session if the first few games feel wrong.

With 8 players or more, sharing out the top player costs a few extra back-to-back rests, because half the group sits out every game. With 9 or 10 the sharing is close but not exact: one person may face the top level once more than the rest, and the lowest level still faces them least.

## Two courts

Set **Setup → Courts** to **2 courts** for two games at once. It needs at least 9 players: with 8, the same two foursomes would swap courts all night. Up to 20 can play.

The plan works differently from one court. The night isn't fixed in advance, because the courts finish at different times. Each time a court finishes, the planner looks at who is free (here, not taking a break, not on the other court) and puts the best next game straight onto that court:

- Whoever has waited longest goes on. Waiting gets more costly each game start someone misses, so nobody waits much longer than the group size forces.
- New partners come first, as on one court. Groups who waited together don't simply go back on together, so the same foursome doesn't keep coming round.
- Levels and **Matchups** work as on one court. The two sides of each game are matched as the game is picked, in both modes.

**Up next** shows the next few games as a forecast. It can change as the courts finish.

What to expect, from simulated nights with random game lengths:

| Players | Games | Every pair partners | Longest wait | Games each |
|---|---|---|---|---|
| 10 | 23 | all but 0–1 pairs | 2 game starts | within 2 |
| 12 | 33 | all 66, once each | 2 game starts | all equal |
| 16 | 24 | 48 new pairs, none twice | 3 game starts | all equal |
| 20 | 24 | 39 new pairs, a few twice | 4 game starts | within 1 |

A game start is when either court begins a game, so two starts is roughly one game's length.

## Live sharing

One phone per court. In **Setup → Live sharing**, tap **Share this session** on one phone. On the other phone, tap **Join with a code** and type the 8-character code. The joining phone takes Court 2 by itself and opens it; the sharing phone stays on **Both**, which means any court no other phone has picked, so it now scores Court 1. Change either under **This phone scores**. Each phone shows the other court's score live, read-only, with **Score it here** to take it over.

- Finished games, breaks, arrivals and setting changes reach every phone.
- If a phone loses signal, it keeps scoring. Its changes go up when the signal comes back, even after a reload.
- If both courts finish at the same moment, each phone puts its next game on its own court. If the two picks clash, one phone re-plans with the other's game in view.
- **Stop sharing on this phone** keeps every game on that phone. **End for everyone** deletes the shared copy; each phone keeps its own games.

### Setting it up (once)

Live sharing uses a Firebase Realtime Database in your own Google account. The free plan is plenty: it allows 100 phones connected at once, and a night uses a few.

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com/). Analytics isn't needed.
2. **Security → Authentication → Get started**, then on the **Sign-in method** tab enable **Anonymous**. Players never sign in; each phone gets an anonymous ID so the database rules can turn away anything else.
3. **Databases & Storage → Realtime Database → Create database**. Pick a location near you and start in **locked mode**.
4. On the database's **Rules** tab, paste the contents of [`database.rules.json`](database.rules.json) and **Publish**. They allow a signed-in phone to read and write a session only if it knows the code, and nobody can list the sessions.
5. **Project settings → General → Your apps**, add a **Web** app (no hosting needed). Copy `apiKey`, `authDomain`, `databaseURL`, `projectId` and `appId` from the config it shows into `FIREBASE_CONFIG` near the top of the live-sharing section in `index.html`, and push. (`databaseURL` only appears once the database exists.)

The `apiKey` isn't a secret: it only identifies your project, and the rules decide what anyone can do. Shared sessions stay in the database until someone taps **End for everyone**; you can also delete old ones from the console's **Data** tab.

## Game modes

Set these on **Setup → Game mode**, or tap a preset:

| Preset | Points to win | Deuce | Time limit |
|---|---|---|---|
| Club 15 (default) | 15 | From 14–14 win by 2, max score 20 | None |
| Quick 11 | 11 | From 10–10 win by 2, max score 15 | None |
| Official 21 | 21 | From 20–20 win by 2, max score 30 | None |
| Timed 10 min | 21 | From 20–20 win by 2, max score 30 | 10 min, tied is a draw |

Each setting can also be changed on its own:

- **Points to win:** 5 to 30.
- **Deuce:** off (first to the target wins), on with a max score, or on with no max.
- **Time limit per game:** off, or 5 to 30 minutes. The timer starts at the first point. When time runs out the side ahead wins. If the score is tied, you choose **Draw** or **Golden point** (the next point wins).

Draws count as half a win in the standings. Changes apply from the game on court, and finished games keep their scores.

## Planning the session

The **Session** section on Setup works out whether your games fit the booking:

- **Session length** is the whole booking, and **warm-up** is the time before the first scored game.
- **Each game** is estimated from the points to win, about 22 seconds a point, and a minute to swap players. After a few games it uses your group's actual pace instead.
- **Rounds** sets how many times everyone partners everyone.

If the games won't fit, it shows a **Too long** warning with one-tap fixes: play to a lower score, add a time limit, or plan fewer games. If there's time left over, it offers to fill it.

## How many games?

These numbers are for one court. On two courts, the session planner counts two games at a time, so about twice as many fit in a booking.

Each game uses two partnerships, so pairing everyone once takes:

| Players | Partnerships | Games needed | Games each | Sitting out each game |
|---|---|---|---|---|
| 4 | 6 | 3 | 3 | 0 |
| 5 | 10 | 5 | 4 | 1 |
| 6 | 15 | 8 | 5–6 | 2 |
| 7 | 21 | 11 | 6–7 | 3 |
| 8 | 28 | 14 | 7 | 4 |
| 9 | 36 | 18 | 8 | 5 |
| 10 | 45 | 23 | 9–10 | 6 |

The app plans this many games (times the number of rounds) when a session starts. In a two-hour booking at about 10 minutes a game, 14 games for 8 players is tight, and the session planner will suggest a fix. If you plan fewer games, the Partners grid shows which pairs will miss out.

With 9 or 10 players the full rotation needs more games than most bookings fit — 23 games for 10 people is over four hours at 12 minutes a game. Plan the games that fit instead: the planner gives out new partnerships first, so nobody partners the same person twice until everyone has partnered once, and the Partners grid shows who missed out. Shorter games help: at 11 points you get through noticeably more.

With 6 or 7 players the planner avoids anyone sitting out two games in a row. With 8, half the group sits each game, so a few people sit out twice in a row to fit every partnership in. From 9 players up it is unavoidable: only four of the people sitting can come on next, so with 9 one of them sits again and with 10 two do. The planner keeps that to the minimum, and nobody sits out more than three games in a row.

## Awards

Each award comes from a rule about the night's results, not from AI, so it works offline. Results shows each one as the title, a line about what it means ("Put their partner on their back and carried the side."), and the facts that earned it. The app gives each player their strongest award, and no two players share one, except **Dream Team**, which goes to both partners. On a quiet night the fallbacks at the bottom of the table fill the gaps, so everyone still ends up with a title of their own, even with 20 players.

Comeback Kid, Front Runner and Hot Streak read the order the points were won in. The app saves that with every game now; games saved before it did don't count for them.

| Award | Earned by |
|---|---|
| The Final Boss | Top of the standings |
| Giant Killer | Beating the night's winner |
| Robbed by the Scoreboard | Winning far more points than games |
| Ice in the Veins | Winning games that went to deuce |
| On Fire | The longest winning streak (3 or more) |
| The Carry | Winning most of their side's points personally: 60% or more of the points tapped to a player on their side, over 3+ games (needs tap-to-credit scoring) |
| Points Machine | The most points scored |
| The Wall | The fewest points conceded per game |
| The Pendulum | Alternating wins and losses all night |
| Strong Finisher | A much better second half of the night |
| Out of the Blocks | A much better first half of the night |
| The Metronome | The steadiest margins |
| The Rollercoaster | The wildest swings between big wins and big losses |
| Iron Lungs | The most total points played |
| Kingmaker | Their partners won more with them than with anyone else |
| Dream Team | The pair with the best record together (2+ games, 3 in 4 won): both partners get it |
| Nemesis | Beating the same opponent the most times (3 or more) |
| Revenge | Losing to someone, then beating them later |
| Comeback Kid | Winning from a third of the target down, like 5 down in a game to 15 |
| Front Runner | Winning 2+ games without ever being behind |
| Hot Streak | The longest run of points in a row on the night (5 or more) |
| Underdog | Beating a side whose levels add up to 2 or more above theirs |
| Demolition | The biggest win of the night, by half the target or more |
| Heartbreaker | Losing 2+ games by just 1 or 2 points |
| The First One On / The Last One Off | Opening or closing the night on court |
| The Social Butterfly / The Utility Player / The Workhorse / The Grafter / The Point Collector / The Steady Hand / The Team Player / The Sparring Partner / The Early Bird / The Night Owl / The Court 1 (or 2) Regular | Fallbacks when nothing else fits |

**Copy for group chat** on Results copies the standings, every award with its reason, and the game of the night, ready to paste.

## Using it at the court

1. Open the site on the phone you'll score with. Use **Add to Home Screen** to get an app icon.
2. On **Setup**, tap **Edit players** to rename people or add players, up to 10 (20 on two courts). Type each new name and tap **Add** (or press Enter), then **Save players** once at the end. Set each player's **Level** (1 to 5, with 5 the strongest) and mark anyone who hasn't arrived as **Not here**.
3. If the group is mixed, check **Matchups**: mix everyone, or keep every game close.
4. Pick a **Game mode** and check the **Session** planner fits your booking, then tap **Start playing**.
5. On **Play**, start the session clock, score each game and tap **Finish**.
6. If the line-up on court is different from the plan, tap **Change line-up** and swap names. The games after it re-plan around the change.
7. At the end, open **Results** and tap **Copy for group chat** to share the standings and awards.

**Reset session** (on Setup) clears the scores but keeps the players and game mode.

## Your data

Scores are saved in the phone's browser storage (`localStorage`). Nothing is stored in this repository, and nothing is sent anywhere unless you share a session live. A shared session's names and scores are kept in your Firebase database under its code until someone taps **End for everyone**.

- Each phone and browser has its own copy.
- Clearing browser data, or using a private window, loses it.
- To keep a night's results, use **Setup → Export to file**. It saves a file such as `doubles-2026-11-05.json`. **Import from file** loads it back on any phone, after asking before it replaces what's there.
- **Copy as text** and **Paste text** do the same through the clipboard, which is handy between two web pages.

## Hosting on GitHub Pages

1. Push this folder to a GitHub repository. Free GitHub Pages needs the repository to be public.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save.
4. After a minute or two the site is live at `https://<username>.github.io/<repository>/`.

Every push to `main` redeploys the site.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole app: layout, styles and code |
| `sw.js` | Offline support (service worker) |
| `manifest.webmanifest` | App name, colours and icons for Add to Home Screen |
| `icons/` | App icons |
| `docs/` | Screenshots for this README |
| `database.rules.json` | Security rules for live sharing, to paste into Firebase |
| `tests/planner-check.mjs` | Checks the planner, one court and two: run `node tests/planner-check.mjs` |
| `tests/awards-check.mjs` | Checks the awards over 3,000 simulated nights of 4–20 players: run `node tests/awards-check.mjs` |
| `tests/browser/` | Drives the app in headless Chrome: one court, two courts, and two phones sharing live against a local database stand-in. Setup steps are at the top of `run.mjs` |
| `CLAUDE.md` | Notes for Claude Code: structure, decisions and conventions |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

To change the names a new phone starts with, edit `DEFAULT_NAMES` in the script in `index.html`. After you push a change, phones pick it up the next time they open the site with a signal.
