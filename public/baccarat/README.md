# Baccarat Studio — Trainer & Strategy Lab

A local, simulated-money baccarat trainer upgraded with a strategy workbench inspired by the Roulette Strategy Backtester. No accounts, external services, dependencies, API keys, or build process are required.

## Run

Extract this archive, enter `baccarat-app`, and serve it from a local HTTP server. Python 3 is sufficient:

```sh
cd baccarat-app
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080/` in your browser. On Windows, use `py -m http.server 8080 --bind 127.0.0.1` instead. The files also work as a static-site deployment. Backtests require HTTP(S) for the local web worker; opening index.html directly supports practice/editor but not worker-based financial backtests.

## Workspaces

- **Play & Record:** practice table, cards, bankroll, chips, eight bet spots, autoplay presets, Bead Road, Big Road, Guide, Stats and Debug Logs. Place chips and click **Record current bets** to create/append an editable legacy layout. Deal with no chips to observe a hand. Start a new practice session to reset the practice bankroll to $1,000. Original statistics storage is preserved.
- **Edit Strategy:** configure layouts, individual rules, linked rules, groups and phase transitions. Choose a programmed preset if you want a history-based selection strategy. Use Validate before saving; preview runs up to 200 hands with the financial settings and seed. The preview displays the actual wagers used, cards, outcome, settlement, bankroll and phase transition, with playback controls.
- **Backtest Results:** configure initial bankroll, per-spot min/max, absolute stop thresholds (0 = off), hands, session count, seed and 1–8 decks. Run a single strategy or compare strategies from the library. Charts show mean and median trajectories, P10–P90 corridor, sample paths and ending-bankroll histogram. Results include ROI, percentile balances, drawdowns, session stop reasons, profitable-session rate, and a 100-point heuristic score. Save/reload testing profiles; export full numerical results as JSON. Cancel a running job at any time. The worker avoids blocking the main UI during financial tests.
- **Strategy Library:** 15 built-in examples/presets, saved strategies, JSON import/export, and a simple randomized practice-example generator. Check 2–12 strategies and select Compare selected, then Run backtest. The same per-session seed gives every strategy the same underlying card order until that strategy stops. Save Current stores a copy locally; export backups for portability.

## Strategy rules

| Capability | Legacy | Phase | Preset |
| --- | --- | --- | --- |
| Layouts | 1–30, cycle in sequence | Exactly one | Programmed selection |
| Reaction | Individual win/loss/push | Entire hand net profit/break-even/loss | Programmed logic |
| Linked rules | Yes; current layout only | No | No |
| Groups and named states | No | Yes | No |
| Wager limits | Clamp positive amounts | Stop if any stake is out of range | Clamp |

All eight original betting spots are supported; one bet per spot in a layout. Every distinct bet ID is unique across a strategy. Legacy adjustment modes: rebet, double, remove, resetOriginal, resetTo, flat, multiplier (current/original), fixedUnit, compoundUnit and formula. Fixed units = 1% of starting bankroll; compound units = 1% of current post-hand bankroll. Example formulas: `2x+5`, `2xorig+1Fu`, `-1Cu`, `reset`. Amounts are rounded to cents. Remove/zero disables the bet for the remainder of the session; if one layout is empty but another has active bets, the empty layout observes a hand; if all are empty, the session stops. Linked rules use current-hand settlements, first match wins; combined break-even checks the net of the current bet and all chosen triggers, ignoring ANY/ALL/EXACTLY ONE for that special outcome. Push leaves the bet unchanged by default, but can be configured.

Phase transitions use profit, breakEven or loss from the sum of all settled bets, including Banker commission. Each transition sets a next phase and performs keep, reset (all original amounts), or multiply (one group); it changes the next hand only. Multiplication rounds to cents, then exact limits are checked before the next hand. Phase mode does not run legacy rules. Group IDs and phase IDs must be unique; use letters, digits, underscores and hyphens, starting with a letter. Up to 50 phases and 30 groups.

Preset mode runs original programmed bet-selection and progression logic through the same financial simulation as other strategies. Follow the Shoe uses the most recent non-tie winner; Opposite Last Winner uses the opposite. Banker/Player pushes retain the previous progression. Preset live practice uses a separate simpler interface; user-defined strategies run in preview/backtests, not in live autoplay.

## JSON format

Baccarat files have `game: "baccarat"`, `version: 1`, a name, and mode `legacy`, `phase`, or `preset`. The format is specific to baccarat; roulette JSON is intentionally rejected. See `examples/` for three importable definitions. Use a unique `uid` for each bet and `spot` from `player`, `banker`, `tie`, `playerPair`, `bankerPair`, `perfectPair`, `big`, `small`. A phase definition adds `phaseGroup` to bets and `phaseRules` to its sole layout. Preset definitions use `preset` and `unit` instead of layouts. The strategy editor validates amounts, IDs, spot names, adjustment parameters, links and phases.

## Accuracy and design changes

- Banker commission and side-bet settlements round to cents instead of whole dollars. Paytables themselves remain unchanged from the trainer (including the app's Perfect Pair payout definition).
- Alternating initial deal order; shoe replacement only before a hand. Cut threshold remains fewer than 20 cards; burn procedure preserved. History resets when a new shoe starts; progression continues. The eight-deck practice shoe uses Math.random; financial tests use a reproducible seeded PRNG. A casino may use different cut-card, burn or payout procedures.
- Main-bet ties preserve Martingale and Paroli sizing. Live practice reports net-profitable hands, distinct from the historical training-statistics metric of correct main bets.
- Bead Road tie markers visible; Big Road has six rows with collision-aware horizontal tails. Derived roads remain unimplemented.
- Original bulk Stats panel remains a separate flat nominal outcome sampler (not a financial backtest); its progressive presets were removed to avoid mislabeling results. Financial tests do not mutate practice statistics.
- Shared test engine handles preview and financial backtest, with explicit inability-to-fund, table limit, stop-loss, take-profit, completed and no-active-bets termination reasons. Ending bankroll remains on charts after a session stops. Score follows the roulette weighting with zero-median correction and no-active-bets penalty; it is not evidence of positive expectation.
- Financial jobs support 3,000 sessions, 5,000 hands per session and up to 12 comparisons, capped at 30 million scheduled hands per job. Charts sample at most 200 intervals to limit memory use.
- Responsive green/gold dashboard, wider desktop workspace, aligned hands, consistent control panels, mobile stacking and labeled sections. No image assets or external fonts needed.

## Tests

Node.js 18+ (a recent Node version recommended):

```sh
node --test tests/*.test.cjs
```

22 checks cover card dealing, settlement, push behavior, seeded comparisons, phase transitions, linked rules, limits, score handling, JSON validation, worker message handling and static UI template initialization. JavaScript syntax and HTML script references were checked. Full browser interaction/visual verification was blocked by the execution environment's browser navigation policy; verify the interface locally after extraction. The template smoke test is not a substitute for a browser test.

## Scope

This is a simulated-money educational application. The backtesting infrastructure is adapted to baccarat, not an exact copy of every roulette feature. Roulette-only wheel settings, number coverage, its 58 built-ins and generator archetypes are not transferred literally. Baccarat has its own examples and a basic generator rather than the roulette generator's full option set. The new custom modes do not offer arbitrary history-pattern expressions or arbitrary JavaScript. Progression rules do not remove the casino house edge.

## Backtesting reliability patch (v2)

Fixed the financial backtest UI failing to send a job to its worker. The UI now waits for a worker-ready message and dispatches the strategy and test configuration exactly once. Startup failures, message errors and startup timeouts are reported in the results workspace; cancellation releases the worker. Progress reports include the final session. If upgrading an older local copy, replace the application files and hard-refresh the page. Existing saved strategy/profile storage keys are unchanged.

Regression tests exercise the Run button event handler through a separate worker VM, result rendering, cancellation, and startup/dispatch errors. Run `node --test tests/*.cjs` from the application folder.
