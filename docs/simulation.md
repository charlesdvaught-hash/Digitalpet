# Batch simulation

Use Node 24 and run `npm ci` once from the repo root. On Windows, use `npm.cmd` if PowerShell blocks npm scripts.

```sh
npm run simulate
npm run simulate -- --count 100 --trials 24 --workers 6 --out build/cohort.json --strict
npm run simulate -- --start 7 --count 1 --trials 24 --out build/replay.json
```

The second command tests 300 pets, one bug, fairy and squid per seed starting at 1. The third replays seed 7 for all starters. Keep the same trial count to reproduce a score. Worker count affects runtime only. The default is four seeds, eight trials per condition and up to six workers. Use disjoint seed ranges and distinct output paths for large batches. The process keeps the batch in memory.

Read `build/balance.json` by default. Check `passed`, then `summaries` by starter and `models[].scores.flags` by seed. Each model includes individual outcomes, ticks and route labels in `layouts` order, plus the coach's rewards per throw. The console prints the first ten flagged pets. Report mode exits 0 on a completed run. Strict mode exits 1 on any flag or failed diversity check. Invalid arguments and execution errors exit 2.

## Reading a result

Each skill gets its own copies of the same 240-neuron starter. Probes reload saved brain and fetch shaping state into a clean yard with learning disabled. Pets share test layouts and noise seeds. All movement comes from the game.

- **Fresh** measures starting strengths. Fetch reports full returns and separately counts pickups. Briars measures crossing without contact.
- **Control** uses twelve practice throws without player rewards. The briar control removes just the learned warning association from the coached brain.
- **Early** spends the same praise and treat actions before each throw, regardless of progress. This can still reward a recent move from the previous throw. Fetch credit looks back 36 ticks from the praise or treat toss, and each event can earn credit once. Treats must be eaten to deliver credit. Early warnings use a distant approach at about 80 pixels, before the yellow marks appear at 58 pixels.
- **Trained** rewards approach and pickup, then carrying, then return over four throws per stage. The separate warning lesson teaches each side once at about 43 pixels. Each probe allows 600 ticks for fetch or 150 to pass the patch. Stalling counts as failure.

Provisional screening floors in `scripts/balanceReport.ts` apply to every pet. Require fresh pickups on 25% and fresh crossings on 12.5% of trials. After training require 50% returns and 25% crossings. Each skill must beat both control and early coaching by 10 percentage points. A control already too close to perfect to show that gain gets a ceiling flag on a tie. Try a harder challenge to measure learning there. Strong starts earn no penalty or exemption. Increase trials to investigate marginal flags. These short runs measure repeatable outcomes with a limited curriculum.

Within each starter, compare pairs of successful trained pets on the same trial. Briars compares passing above or below. Fetch compares direct returns with left/right detours reaching 20% of pickup-to-mat distance, excluding carries shorter than 40 pixels. Require at least three pets, six comparable pair observations and 10% route disagreement per skill. A single-seed replay always has insufficient variety evidence. These route labels detect obvious convergence. Establishing a lasting preference needs repeated choices across more situations.
