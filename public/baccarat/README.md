# Baccarat Trainer — Foundations

Mobile-first web build, plain HTML/CSS/JS (no build step, no dependencies).
Open `index.html` in a mobile browser to run it, or host the folder anywhere static files are served.
There's also a bundled single-file preview shared in chat if you just want to sanity-check
rendering — the multi-file version here is the one to keep developing against.

## Structure
```
index.html        Markup only
css/style.css      All styling (compact felt table, chip tray, boards, mobile-safe-area aware)
js/logger.js       ErrorLogger — in-app debug log panel + catches uncaught errors
js/engine.js       Shoe, dealing, standard baccarat draw rules, outcome calc (no DOM)
js/paytable.js     Every bettable spot (main + side bets) and its payout/evaluation
js/chips.js        Chip denominations + BetSlate (which chips sit on which spot)
js/bot.js          Autoplay strategy + staking-plan presets (Martingale, Paroli, Fibonacci,
                    etc.), plus AutoPlayBot (the timed autoplay loop)
js/boards.js       Bead Road + Big Road grid logic (streak grouping, tie marks) — no DOM
js/guide.js        Real-time tip generator, live shoe tally, and Guide-panel reference content
js/stats.js        Session + overall stats, persisted via localStorage + JSON export/import
js/simulate.js     Bulk round simulation (fresh shoe) that feeds StatsStore for a bigger,
                    more accurate statistical sample without touching the live game
js/ui.js           All DOM rendering (cards, boards, felt spots, chip stacks, panels)
js/main.js         State + event wiring, glues the above together
```

Files are loaded via plain `<script>` tags in `index.html` (in dependency order), not ES
modules — this keeps it runnable directly from the filesystem without a server, which
matters for quick mobile testing. If you open it via `file://` and the CSS/JS don't seem to
load, unzip with an app that preserves folders, or run `python3 -m http.server` from inside
the folder and open it over `http://localhost:8000` instead — some mobile browsers sandbox
local files individually and won't fetch sibling resources.

## Current features
- Full standard baccarat rules (natural 8/9, third-card draw tables for Player & Banker)
- Casino-chip betting on a compact, outlined felt layout modeled on a real mini-baccarat
  table (PLAYER/BANKER/TIE pill boxes with authentic wording, PAIR boxes at the corners,
  Perfect Pair, Big/Small)
- Two switchable pattern boards: **Bead Road** (sequential fill) and **Big Road** (streaks
  grouped into columns, ties marked on the last cell) — tab between them above the felt.
  (Derived boards — Big Eye Boy, Small Road, Cockroach Road — are deliberately not
  implemented yet; their column-comparison rules are easy to get subtly wrong, which would
  actively mis-teach board reading)
- Autoplay with 7 presets spanning flat betting (Always Banker/Player, Follow the Shoe,
  Chop Chase) and staking systems (Martingale, Paroli, Fibonacci — all on Banker), a Turbo
  button, and a speed slider down to 50ms/hand
- **Run Simulation** (in the Stats panel): instantly plays 1,000 / 10,000 / 100,000 rounds
  against a fresh shoe using any preset, feeding the results into overall stats for a much
  larger sample — without touching your live bankroll or shoe
- Stats page (📊 icon): session and all-time Banker/Player/Tie win rates and correct
  main-bet %, with a live auto-save status check, plus Export/Import to a JSON save-file
- Real-time guide: a one-line tip after every hand, plus a Guide panel (📘 icon) on reading
  boards, betting strategies, and why baccarat card counting is weak, with a live shoe tally
- Debug log panel (🛠 icon) showing recent info/warning/error events

## Roadmap (not yet built)
The stated end goal is a trainer that teaches players to read boards, practice strategies,
and learn card counting, via guides and practice-vs-bot play. Not yet built: derived boards
(Big Eye Boy, Small Road, Cockroach Road), the real casino "dragon tail" overflow rule for
Big Road columns past 6 rows, and deeper interactive strategy/counting drills beyond the
reference write-ups, presets, and live shoe tally.

## Extending later
- Add a new autoplay/staking preset: add an entry to `AutoStrategies` in `js/bot.js`
  (`pickSide` for which side to bet, `nextUnits` for how big — see `advanceProgression`
  for how win/lose/push feeds back into it)
- Add a new bet spot or side bet: add an entry to `BetSpotsPaytable` in `js/paytable.js` and
  a matching felt button in `index.html`
- Add a new pattern board: add a builder function to `js/boards.js` and a render case in
  `UI.renderBoard`
- Porting to another platform: `engine.js`, `paytable.js`, and `boards.js` have zero DOM
  dependencies, so their logic can be lifted as-is; `ui.js`/`main.js` are the
  platform-specific layer to rewrite
