# PvP Building Blocks — Yard Games → Arena Tactics

Source: arena.ai brainstorm (gemini-4-hydrogen-high vs claude-sonnet-5-5-high, winner: sonnet)
+ consult synthesis (gemini-2.5-flash). This doc is the consolidated ladder.

## The governing principle

The opponent is **a stranger in the sensor vector**. The brain sees relative
position/velocity, contact, sound, scent, fatigue, temperature — a rival creature
is a faster, noisier, scented ball that pushes back. Transfer from a yard game to
PvP therefore depends on **sensory-channel overlap**: a skill learned on a ball
transfers only if the training stimulus occupies the same channels (bearing rate,
closing speed, scent, sound) the opponent will present.

## Opening trio (hours 0.5–3)

Ordered so first *visible* learning lands inside ~15 minutes, and each game
teaches the player that their timing is the instrument.

1. **Cliffside Treat — Commit & Brake**
   Treat/ball tossed just short of a briar edge. Praise only when the creature
   brakes cleanly; unmodulated bursts carry it into the thorns (contact prick =
   honest punishment). Teaches inhibitory/stopping dynamics — an unshaped
   reservoir is a ballistic missile.
   Player hook: chime timing is legible within 15 min — too early = stops short,
   too late = thorns.
2. **Metronome Volley — Cadence Timing**
   Elastic rebound post; phase-locked rally. Smooth predictable sensory feedback
   is itself intrinsic reward (DishBrain/FEP). Player shifts post distance /
   ball weight to retrain recurrent time constants; treat on 3+ clean volleys.
   Player hook: first flow state — double-dutch with a living net, not reacting
   to static events.
3. **Crosswind Fetch — Predictive Intercept (LEAD)**
   Crossing throws; praise at the intercept point, not the launch. The moment
   the creature cuts a chord ahead of the ball's vector instead of tail-chasing
   is the "it predicted me" threshold.
   Failure mode by design: straight-on throws teach pure pursuit — curriculum
   diversity is the lesson.

## Unlock order (hours 4–14)

- **Hours 4–8 — Disruption layer:** *Bait-and-Switch / Shell Game* (LET GO /
  Cue-Gated Reset). Once the creature has ~2s target-stickiness, carry ball A
  away + acoustic cue; treat only on rapid re-lock to ball B. Breaks rigid
  superstitions; becomes the disengage/reflex cue in PvP.
- **Hours 9–14 — Tactical inhibitors:** *Relay Fetch* (PACE — 5 throws no rest,
  pet only when the creature voluntarily settles) and *Pendulum Bumper*
  (precursor-cued evasion — whistle ~0.4–0.7s lead, then FADE the whistle as the
  brain binds the hazard's own loom/whoosh). Maps to disengage/dodge timing.

## Tactics are combinations, not blocks

- Feint = partial HOLD (the crouch alone) → draw a commit → SHY
- Ambush = HOLD + GROUND
- Kiting = LEAD + SHY + PACE
- Feint resistance = LET GO
- Bait-and-punish = SHY + HOLD

## The match layer (coaches, never controllers)

Suggested objective: **Tug-Fetch** — one ball, two return rings; score by
carrying it home; a bump dispossesses. Reuses every behavior the creature
already knows.

- **Pre-match draft:** alternate placing 2–3 props (briar patch, rebound stone,
  scent-lure post). Sculpt geometry to trigger your creature's trained habits
  and punish the opponent's visible quirks.
- **Budgeted mid-match calls** (all physical — both brains hear them):
  whistle ×2/round, praise chime (eligibility credit-assignment gamble),
  treat toss ×3 (lure/trap), second-ball drop ×1 (weaponized Shell Game),
  timeout carry ×1 (emergency: lock decay + partial fatigue recovery).
- **Corner time between rounds:** pet (lower arousal), treat, one whistle/chime
  refresher to consolidate winning pathways or soothe briar trauma.
- **Open question:** in-match plasticity ~20–30% rate in casual (rematch
  dynamics, exploits decay), frozen snapshots for ranked.

## Quirks are win conditions (and tells)

- ~2s target-stickiness → perpendicular feints leave them charging air
- Whistle generalization → an over-whistled opponent freezes at YOUR whistle
- Briar trauma → hazard placement herds them
- L/R handedness → sidestep to their weak turn side
- Low crouch threshold → accidental feints are also tells
- Metagame loop: ghost replays for scouting → counter-upbringing drills →
  extinction drills to desensitize your own exploited tells

## Cut list (and why)

- **Garden Layout / static maze navigation early:** reservoir without motor
  grounding produces corner-stuck thrashing — pathfinding overhead, not
  plasticity. Churn risk in hour 2. Reintroduce as pre-match draft later.
- **SHY counter-drill as mandatory ritual:** desensitizing a freeze-generalized
  net is invisible, tedious work for the player. Keep the whistle-fade
  discipline inside Pendulum Bumper instead — same protection, legible stakes.
- **Ghost-sparring tool in the opening arc:** premature abstraction; the player
  bonds with *their* physical creature first. Lands at hour ~10+ as the
  scouting layer.

## What the two failure modes look like

- **Inert Lump** — fixed by rhythmic/cadence drills keeping baseline firing
  healthy.
- **Hyper-Fixated Autopilot** — fixed by Shell Game / reset drills that exploit
  and break target-stickiness.

## Proving transfer (metrics, not vibes)

- Pre/post twin test: snapshot weights before and after a yard game; pit both
  frozen against a standardized opponent in NOVEL geometry/scent.
- Frozen-in-match vs live-plasticity-in-match isolates yard transfer from
  in-bout adaptation.
- Specificity matrix (train block i, measure block j): diagonal should dominate;
  off-diagonal movement = generic arousal, not a skill.
- Timing dose-response: shift/randomize praise timestamps — learning must peak
  at the eligibility window, proving the player's hand matters.
- Engagement proof: transfer entropy opponent-velocity → own-motor-output, vs
  time-shifted surrogates. If a "fight" is two independent chasers, it stays
  flat.
- Per-block diagnostics (open-loop benchDiode-style):
  - LEAD: steering slope ∝ target *bearing-rate*, not just bearing
  - Commit&Brake: hazard overshoot rate; impulse-per-fatigue ratio
  - Evasion: pre-contact lateral Δv vs false-positive veer on stationary threat
  - Cadence: counter-window hit % + sensory-entropy drop vs naive twin
  - LET GO: target-lock half-life (~2.0s → <0.6s on cue)

## Unverified leads from the consult (check before leaning on)

- Eligibility trace decay window vs human reaction latency — our ~2s trace is
  implemented, but the claim that this is "the" sweet spot for human-in-the-loop
  reward timing is a heuristic, not measured here.
- Whether 200 recurrent neurons can hold simultaneous 2D tracking + phase-lock
  without interference — the volley/fetch benchmarks suggest capacity exists,
  but a combined-task interference test is unwritten.
