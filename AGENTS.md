# AGENTS.md — Digitalpet ("Organoid Playpen")

## Overview
A 16-bit retro playpen built with **React 19 + Vite + TypeScript + Tailwind CSS** where a creature driven by a biologically inspired spiking neural network (Izhikevich neurons) interacts with the player.

- **Legacy engine (v4):** `src/engine/organoidBrain.ts`, `src/engine/episodeShaper.ts`, `src/engine/playpenWorld.ts` — kept intact for existing saved companions.
- **Experimental true-reservoir engine (v5):** `src/engine/reservoirBrain.ts` — honest biocompute substrate grounded in DishBrain/FEP, Liquid State Machines, and variance-reduced Exploratory Hebbian plasticity.
- **Play system & design manifesto:** `docs/play_system_design.md` (one embodied learner across many situations).
- **Brainstorm & benchmark notes:** `docs/game_mode_brainstorm.md`.
- **Post-fetch game design (from merged PR stack):** `docs/little_wilds_design.md`; mobile release path: `docs/mobile.md`; batch simulation: `docs/simulation.md`.

---

## Core Design Principles (Do Not Violate)

1. **The organoid is the actual learner — not decoration.**
   - *You don't operate a pet. You make a life with one.*
   - Do **not** hardwire manual "hit the button at exact millisecond X" reward windows or separate per-minigame behavior controllers.
   - Do **not** add JS steering overrides, target-seeking `motorBias` injection, or hardcoded distance/state-machine tricks pretending to be learned behavior.
   - Boundary: **Activity (world protocol) → Physics/sensory & body feedback → Persistent recurrent brain → Low-level actions → Physics resolves.** Telemetry and scores *observe* the loop; they never steer it or secretly become reward signals.
2. **One common sensorimotor contract (transfer over bespoke flags).**
   - Give the brain **physical evidence** (relative position/velocity, contact, sound, scent, fatigue, startle, pain, temp) — **never** semantic inputs like `dodge_now`, `ball_incoming`, `fetch_input`, or `briar_input`.
   - Only expose motor actions the body can actually perform (e.g., don't fake throwing/aiming before adding real aim-and-release actuators).
   - Route sensory inputs **into** the recurrent spiking reservoir via topographic 3D MEA electrode patches (`ReservoirBrain`), never directly into motor pools.
   - **No** forced L/R symmetry copying (`symmetrizeDirectionalPools`). Let real asymmetry/handedness emerge.
   - **Strict Dale's law** (`daleViol === 0`): excitatory presynaptic neurons stay `>= 0.001`, inhibitory stay `<= -0.001`, no `NaN`.
   - Separate **consequences** (e.g., harmless splat/startle, contact pain, target ring), **reinforcement**, and **scores/telemetry**.
   - Preserve emergent quirks (hesitation, circling, stubbornness, handedness) instead of patching them out with JS.
3. **Separate state categories & support deterministic replays.**
   - Keep **inherited/initial genome**, **learned state** (weights/eligibility/baselines), **momentary physiology**, **world state**, **PRNG state**, and **history/journal** cleanly separated so saves, clones, branching experiments, and headless replays are honest.
4. **Evaluate honestly — watch out for fake-outs.**
   - Always compare plastic networks against **frozen-weight controls**, **no-reward**, and **varied layout/speed/angle** on identical seeds and fixed-tick simulation.
   - Use **randomized cues** (never strict `t % 2 === 0` alternation — a network can score `0.93+` via a win-stay/lose-shift global bias oscillator with zero L/R discrimination).
   - Verify learning with open-loop **`benchDiode()` slope** (and confirm slope **flips sign** on reversal tasks), not just raw task score.
   - Verify cross-activity transfer empirically before claiming it.

---

## Key Files & Current State

| Path | Role / Status |
|---|---|
| `src/engine/organoidBrain.ts` | Legacy v4 SNN (`N=240`). Note: isolates sensory pools from reservoir (`if (k < SENSORY_END) continue;`, line ~455), uses direct `linkPool` sensorimotor priors, skips turn motors in STDP/homeostasis, and calls `symmetrizeDirectionalPools()`. |
| `src/engine/episodeShaper.ts` | Legacy v4 milestone tracker. `computeMotorBias()` injects scripted steering down to a `0.22` floor. |
| `src/engine/playpenWorld.ts` | Playpen physics & world state. Has legacy JS fence-turn override (`turnDelta += centerAng * 0.16 * wallSense`, line ~1019). Includes `setTrainerFeet()`. |
| `src/engine/skillSkeleton.ts` | Per-individual physical style parameters (`twirl`, `stallLunge`, `burstSprint`, `sweepSteer`). |
| `src/engine/breeding.ts` | Blends parent traits, `SkillSkeleton`, and ~35% of sensorimotor pathways. |
| `src/engine/reservoirBrain.ts` | **Experimental v5** `ReservoirBrain` (`N=286`: 56 sensory, 200 recurrent liquid, 30 motor readout). Topographic golden-spiral MEA inputs, zero direct sensor→motor shortcuts, zero L/R copying, `applyFeedback()` + variance-reduced `applyEpisodeFeedback()`. |
| `scripts/eval_creature_types.ts` | Baseline v4 benchmark (Tuffet / Pipwisp / Inkip) with `benchDiode` & relocated MapB. |
| `scripts/test_fetch_emergence.ts` | Legacy v4 multi-session fetch shaping test. |
| `scripts/eval_true_reservoir.ts` | Headless benchmark comparing v4 unscaffolded vs. v5 `ReservoirBrain` vs. frozen controls on Fetch, DishBrain Volley, and Rule-Flip Reversal. |
| `docs/game_mode_brainstorm.md` | Draft notes on organoid-native game modes, v4 audit, and v5 benchmark results. |

---

## Verified Baseline & Benchmark Gotchas

- **v4 unscaffolded collapses:** Stripping `EpisodeShaper.computeMotorBias` and the JS fence-turn override drops v4 Fetch from `22–24/24` (baseline) to **`0/18`** across seeds `101/202/303` (`6,385–7,778` wall bumps).
- **v5 requires healthy SNR + topographic separation:** Early flat-random v5 had `0.099` nA motor synaptic current vs. `3.6` nA noise (`1:36` SNR) and `0.983` L/R cosine similarity. Golden-spiral 3D MEA patches reduced L/R cosine similarity to `0.815` (`5.1×` sharper `mean |diff|`).
- **v5 variance-reduced episode EH (`applyEpisodeFeedback`) works on pure scalar `+1 / -1`:**
  - Randomized-cue Rule-Flip (200 pre → FLIP → 200 post, seeds `101–505`): plastic `0.848 (slope +0.155)` → `0.824 (slope -0.089)` vs. frozen `0.468 (+0.009)` → `0.456 (-0.001)`, `daleViol = 0`.
  - DishBrain Volley (500 rallies, zero reward button): plastic `0.344 → 0.436 (slope +0.050)` vs. frozen `0.346 → 0.350 (slope +0.020)`, `daleViol = 0`.
  - Multi-step Fetch from scratch in 18 throws is still `0/18`, though all 3 seeds improved `benchDiode` slope and slashed wall bumps (`5433→1159`, `8191→5751`, `8536→3107`). Latest re-run confirms the pattern (v5-plastic `8625→2438`, `8063→1859` wall bumps purely from FEP negative feedback).
- **Uniqueness is measurable (`eval_uniqueness.ts`):** after identical rule-flip training, trained brains' probe fingerprints land ~2x further apart than frozen controls — experience amplifies individuality. Per-seed post-training fetch bias also diverges (`+0.25` / `-0.08` / `-0.21` = emergent handedness).
- **Volley caveat:** the recorded 500-rally result (`0.344→0.436`) did not reproduce at 300 rallies in the latest run (all configs `~0.25–0.31`, `full_FEP` slope `-0.056`). Volley learning looks parameter/rally-count sensitive — treat single-run volley numbers as noisy.
- **Fetch chain diagnosis (`diag_fetch_chain.ts`):** the reservoir is NOT silent — reservoirActiveFrac ~0.27, steering correlation r~0.08 (matches DigitalOrganoid's best FEP baseline). The bottleneck is the motor voice: grab mean 0.009 vs threshold 0.04, forward mean 0.010 vs the 0.02 speed offset — learned steering can't drive the body.
- **New heritable drive params** (`ReservoirConfig`, serialized in genome): `motorTonic` (5.8), `motorCoupling` (24), `motorWeightBudget` (5.5), `sensoryGain` (48). `motorTonic=11` produces the first real fetch + pickups 4–6; `motorCoupling=36` pushes meanGrab past threshold but non-selectively.
- **`epEH` fetch caveat:** episode-EH alone gives the best slope gain (+0.105) and neutralizes grab anti-correlation, but its negative-reward path creates a frustration spiral — failed throws trigger noise bursts → more failures (wall bumps accelerate 3098→12013 over 40 throws). Don't use epEH for fetch until the burst feedback is damped.
- **Breedstock (`eval_fetch_breedstock.ts`):** GA over serialized genomes works mechanically — best pilot lineage (pop10/gen12) hit fetch=1 pick=7 slope+=0.136 with drifted params (lr 0.0062, rolr 0.122, noise 2.74, fep 0.84). Matches DigitalOrganoid's verdict that selection > lifetime-STDP, but pilot scale is too small to conclude — needs pop~16+/gen~40 (≈35 min).
- **40-throw horizon test (`eval_fetch_horizon.ts`):** more throws alone don't close the chain — pickups accrue ~1/7 throws, fetches stay ~1; the hold→feet→drop tail starves for training events.
- **Natal development + innate valence (`natalDevelopment`, `innateValence` config, `motorBabble` input field):** motor-babble + drifting-stimulus developmental phase with a weak proto-orienting prior (babble biased toward stimulus side). Results (2-seed 18-throw sweep): natal alone doesn't fetch, but natal+tonic=11 lifts pickups 1→4–6 and cuts wall bumps 11723→7108; `natal2400+tonic11+rolr0.25` got 1 fetch. Slow eligibility trace (~330-tick `eligSlow`, decays 0.996, applied at 0.45 weight) now coexists with the fast ~83-tick trace — addresses the hold→drop credit starvation. `eval_natal_birth.ts`: post-natal biases are non-zero and divergent in sign across seeds (−0.057..+0.040) with 4/5 positive benchDiode slopes (proto-orienting stuck), but bias spread only 1.2× pre-natal — random init already gives individuality; natal adds sign-coherent structure, not more spread.
- **Scaled breedstock GA (pop16/gen30, natal + extended param space incl. motorTonic/motorCoupling/sensoryGain/innateValence):** champion lineage `955908097` reached fit=5.32 (fetch=2, pick=6, wall=3970 vs gen-0's 9532) — selection evolved a CALMER player (valence drifted DOWN to 0.58, tonic up to 7.3, lr up to 0.0251). Hall of fame persists per-lineage bests in `data/breedstock_hall_of_fame.json` (append-only, git-tracked); working genomes in `build/breedstock_roster.json` (gitignored).
- **Showdown on HELD-OUT seeds 101/202/303 (`eval_v5_showdown.ts`):** champion generalized — fetch=1, **pick=13** (best of all contenders), wall=4241 (lowest). Second lineage also fetched 1. Stock v5: 0 fetch/7 pick/11604 wall. **v4-unscaffolded fetched 3** but at 23962 wall bumps and only 5 pickups — a thrasher that lucks into deliveries (note: its grab readout gets an engageTarget*0.5 boost). Style inversion: v4 converts 3/5 pickups to fetches, v5-champion converts 1/13 — v5 is the better navigator, v4 the luckier finisher. Fingerprint pairwise distance among v5 contenders mean 1.202 (min 0.806, max 1.613) — roster members are genuinely distinct individuals post-eval.
- **Don't break legacy saves:** Keep `organoidBrain.ts` v4 serialization intact unless explicitly asked to migrate saves.

---

## Commands

```powershell
# Install dependencies (clean install works now that the esbuild pin is gone;
# use --legacy-peer-deps only if npm ci complains)
npm ci

# Type-check (note: package.json "lint" runs tsc --noEmit)
npm run lint

# Dev server
npm run dev

# Build
npm run build

# Node 24 test suites (yard input, pixel effects, briars, balance, coaching)
node --import tsx --test scripts/*.test.mjs

# Cohort screening — run before/after changing reward credit
npm run simulate -- --count 12 --trials 12 --strict

# Benchmarks
npx tsx scripts/eval_creature_types.ts
npx tsx scripts/test_fetch_emergence.ts
npx tsx scripts/eval_true_reservoir.ts
npx tsx scripts/eval_uniqueness.ts
npx tsx scripts/test_play_system.ts
```

## Notes for Next Agents
- Next logical vertical slice is wiring `ReservoirBrain` into a playable **Rule-Flip Sandbox** or **DishBrain Volley** mode in `src/App.tsx` / `src/game/` (keeping legacy v4 available).
- Before claiming any new learning result, double-check with randomized trials, a frozen-weight control, trial-by-trial logs, and `benchDiode()` slope sign.
