# Digitalpet ("Organoid Playpen") — Game Mode & Living-Brain Brainstorm (Draft)

> Draft notes capturing our ideas so far so nothing gets lost.  
> **Guiding Principle:** The digital organoid is **not** decoration over a scripted robot. No hardwired "hit button at exact millisecond X" timing windows, no JS steering overrides pretending to be learning. Lean hard on real biocompute research:
> - **DishBrain / Free Energy Principle (FEP)** (Kagan et al., *Neuron* 2022): closed-loop predictable stimulus vs. unpredictable high-entropy noise bursts.
> - **Liquid State Machines / Reservoir Computing** (Maass et al.): sensory inputs enter the recurrent spiking reservoir so fading temporal states do real compute (sequence, rhythm, velocity, context).
> - **Three-factor plasticity & homeostasis**: dopamine/entropy-modulated STDP, eligibility traces, Dale's law, structural/intrinsic balance.
> - **Honest embodiment**: imperfect local sensors, physical error consequences, genuine quirks/handedness/superstitions.
>
> **Player's role:** Shape the *physics, stimuli, obstacles, and rules of the habitat* — rather than acting as a manual timed reward button.

---

## 1. Honest Audit: Where the Current Codebase Still "Fakes" It

Verified against the current files in `src/engine/`:

- **Sensory isolation from the reservoir** — `src/engine/organoidBrain.ts:455` (`if (k < SENSORY_END) continue;`) blocks sensory pools from feeding into the recurrent reservoir. The reservoir runs in parallel instead of computing over sensory streams.
- **Hardwired directional priors & forced symmetry** — `src/engine/organoidBrain.ts:518-547` directly links `sBallLeft -> mTurnLeft`, `sBallRight -> mTurnRight`, `sFeetLeft -> mTurnLeft`, `sFeetRight -> mTurnRight`, etc. `symmetrizeDirectionalPools()` (`organoidBrain.ts:678-734`) forces L/R weights together on reward.
- **Excluded turn/sensorimotor plasticity** — `src/engine/organoidBrain.ts:992-1012` skips sensorimotor synapses and turn motor neurons during normal STDP/LTD updates (and homeostasis skips turn motor neurons around line `1029`).
- **Scripted JS motor biases** — `src/engine/episodeShaper.ts:241-307` (`computeMotorBias`) computes explicit target-seeking motor drives and injects them via `setMotorBias`, keeping a permanent floor of `scaffoldWeight = 0.22`.
- **JS navigation overrides & animation triggers** — `src/engine/playpenWorld.ts:1014-1020` injects fence-avoidance heading correction (`turnDelta += centerAng * 0.16 * wallSense`); `playpenWorld.ts:799-816` routes butterflies/roam targets through `treatLeft`/`treatRight`; `playpenWorld.ts:892-918` triggers `crouch`/`twirl` state-machine animations at hardcoded distance ranges.

---

## 2. Core Game Mode Ideas (Built for Real Organoid Compute)

### 1. Volley / Keep-Up *(DishBrain-Style Closed Loop)*
- **Player action:** Bat or toss a slow bouncing ball/orb back and forth across the yard with the pet (two-player Pong / keep-up feel). No Praise button required.
- **Brain mechanism:** Direct FEP closed-loop feedback — clean rallies/returns deliver smooth, coherent sensory input; drops/misses trigger a brief high-entropy noise burst across the sensory array. The network reorganizes recurrent weights to make its sensory world predictable.
- **Why it's fun:** You can feel when the living network locks into a rally with you, and when you throw a curveball you watch it stumble and re-adapt live. Quirks (camping a side, late dashes, bank shots) emerge genuinely.

### 2. Rule-Flip Sandbox *(Online Adaptation & Reversal)*
- **Player action:** Place interactive yard tiles/toys (Warm/Cool pads, Chime/Buzzer, Red/Blue toys, wind/current fan) and **flip the rules mid-session** — swap which interaction yields calm predictable feedback vs. chaotic static, or alter terrain/physics.
- **Brain mechanism:** True continual online learning & credit assignment. Unlike a scripted bot, a plastic FEP organoid stalls, bursts with exploratory noise, unlearns old pathways, and converges on a new strategy (often differently every run).
- **Why it's fun:** Plays like running gentle experiments with a smart octopus — discovering whether your pet generalizes, gets stubborn, or finds an unexpected loophole.

### 3. Echo Jam *(Reservoir Temporal Memory)*
- **Player action:** Tap chime pads or send rhythmic ripples in simple patterns (slow-slow-fast, alternating L/R, call-and-response). The pet can bump pads or chirp/hop.
- **Brain mechanism:** Directly tests **Liquid State Machine** fading memory — a feedforward reflex cannot hold intervals or sequences. Only when sensory inputs enter the recurrent spiking reservoir can transient liquid states encode timing and call-and-response.
- **Why it's fun:** Feels like jamming with a creature whose internal rhythms gradually sync with (or invent counter-beats to) yours.

### 4. Obstacle Garden *(Local Sensing Only — No GPS Compass)*
- **Player action:** Sketch or drag rocks, hedges, and tunnels in the yard, then place a scent/chime/ball on the far side.
- **Brain mechanism:** Remove omniscient `ballAngleDiff` compass input; provide honest local embodied sensors (whisker/antenna proximity rays, local scent gradient, bump/stall signals). The recurrent reservoir has to build navigation, detouring, and short-term memory of where it just bumped.
- **Why it's fun:** Redesigning the maze becomes an evolving puzzle between you (architect) and your pet's spatial brain.

### 5. Two-Organoid Playdate *(Emergent Social Dynamics)*
- **Player action:** Put two raised pets (different breeds, histories, or generations) in the same playpen with shared toys/props and observe or gently perturb the yard.
- **Brain mechanism:** Each brain senses the *other* pet's position/motion/chirps with zero scripted "follow" or "share" code. Mirroring, chasing, avoidance, territoriality, or accidental passing emerges from coupled dynamical systems.
- **Why it's fun:** Every pairing behaves differently, and watching how a bold organoid reshapes a shy one is genuinely compelling.

### 6. Blind Discovery / "What Is It Doing?" *(Player as Ethologist)*
- **Player action:** Open sandbox with no fixed checklist — drop odd objects (rolling acorn, mirror puddle, metronome, soft fan, warm lantern) and watch what habits/attractors self-organize. Optionally toggle a **non-invasive EEG / raster overlay** *after* watching to inspect which reservoir clusters actually drove a weird invented ritual.
- **Brain mechanism:** Spontaneous attractor dynamics, intrinsic curiosity / prediction-error reduction, unscripted habit formation.

---

## 3. Earlier Ideas Worth Salvaging (Once Un-Faked)

Keep these concepts as *emergent environmental mechanics*, not timed-button scripts:
- **Moving Goalpost Fetch** — Player uses `setTrainerFeet()` to physically relocate during play so the pet can't rely on a static "south wall" habit.
- **Thermal / Shade Tradeoffs** — `SUN_ZONE` and `SHADE_ZONE` as genuine homeostatic tension (energy/temperature vs. curiosity/play), giving species preferences real gameplay meaning.
- **Breeding Across Divergent Habits** — Keep `src/engine/breeding.ts`, but pass down genuinely learned reservoir/readout organization and traits discovered across these modes instead of scripted style toggles.
- **Treat Trails / Free-Form Lures** — Dropping items to create organic spatial gradients rather than hard-scored slalom checkpoints.

---

## 4. Core Architectural Shifts Needed Before Prototyping

1. **Wire sensory inputs into the recurrent reservoir** — remove the `k < SENSORY_END` isolation so all sensory streams mix inside the 240+ neuron liquid; let plastic readout/recurrent pathways actually drive motion instead of fixed L/R reflex wires.
2. **Remove `symmetrizeDirectionalPools()` and `EpisodeShaper.computeMotorBias()`** — replace scripted motor injection with true closed-loop feedback (FEP entropy/predictability + three-factor STDP + eligibility traces + metabolic cost).
3. **Honest embodiment** — remove JS fence-turn overrides (`playpenWorld.ts:1014-1020`) and let collisions, stalls, handedness, and weird strategies happen for real.
4. **Preserve emergent weirdness** — don't patch out hesitation, circling, stubbornness, or loops; let the living dynamics generate personality (and only intervene through environment/physics).

---

## 5. Open Decisions / Next Steps

- [ ] **Pick first vertical-slice prototype:**
  - *Option A:* **Volley / Keep-Up** (cleanest proof of DishBrain-style FEP learning with zero reward buttons)
  - *Option B:* **Echo Jam** (strongest showcase of recurrent reservoir fading memory)
  - *Option C:* **Rule-Flip Sandbox** (strongest live demo of real-time adaptation vs. scripted bots)
- [ ] **Save compatibility:** Keep `organoidBrain.ts` v4 intact for legacy saves and build a parallel "true reservoir" brain v5 / experimental mode, or refactor v4 directly?
- [x] **Headless benchmark test:** Built `src/engine/reservoirBrain.ts` (experimental v5) and `scripts/eval_true_reservoir.ts` to compare baseline v4, unscaffolded v4, and v5 true reservoir vs. frozen-weight controls.

---

## 6. Restructuring Experiment Results (First Pass)

Tested headlessly across seeds `101–505` with **zero JS `motorBias`**, **zero JS fence-turn override**, **zero direct sensor→motor shortcuts**, **zero L/R symmetry copying**, and **strict Dale's law** (`daleViol = 0` throughout):

| Setup | Task | Result | Key Takeaway |
|---|---|---|---|
| **Baseline v4** (as shipped) | Fetch (`eval_creature_types.ts`) | MapA `22–24/24`, MapB `28–30/30` | `diodePre` slope is already `0.07–0.12` before training; relies on JS scaffolding. |
| **v4 Unscaffolded** (`motorBias` & wall override stripped) | Fetch (18 throws × 3 seeds) | **`0/18`, `0/18`, `0/18`** (`6,385–7,778` wall bumps) | Without JS scaffolding, even v4 (with its hardwired `sBallLeft -> mTurnLeft` link) pins itself to the fence. |
| **v5 True Reservoir** (initial raw EH, flat random projection) | Fetch (18 throws × 3 seeds) | `0–1/18` (`0–8,801` wall bumps) | Complex multi-step Fetch doesn't emerge from scratch in 18 throws (36:1 noise-to-signal before SNR fix). |
| **v5 True Reservoir** (topographic 3D MEA, alternating cues) | Rule-Flip | `0.928 -> 0.896` vs frozen `0.456 -> 0.512` | **False-positive catch!** Trial-by-trial check (`slope = -0.0096`) caught a global win-stay/lose-shift oscillation on `t % 2 === 0`. |
| **v5 True Reservoir** (topographic 3D MEA + variance-reduced episode EH, **randomized cues**) | **Rule-Flip** (200 pre → FLIP → 200 post) | **Plastic `0.848 (slope +0.155)` → `0.824 (slope -0.089)`** vs Frozen `0.468 (+0.009)` → `0.456 (-0.001)` | **5/5 seeds genuinely learned AND reversed physical steering slope sign** (Seed 505: `0.84 -> 0.96`). |
| **v5 True Reservoir** (topographic 3D MEA + variance-reduced episode EH, **no reward button**) | **DishBrain Volley** (500 rallies) | **Plastic `0.344 -> 0.436 (slope +0.050)`** vs Frozen `0.346 -> 0.350 (slope +0.020)` | Real learning above frozen control (Seeds 303/404/505 hit `0.45–0.49`), zero hardwiring. |

**Three key biophysics findings that unlocked real learning:**
1. **Signal-to-noise ratio:** Original random reservoir had `0.099` nA synaptic current vs `3.6` nA motor noise (`1:36` SNR) and `0.983` L/R cosine similarity.
2. **Topographic 3D MEA sensory inputs:** Golden-spiral electrode patches into the 3D reservoir (still *zero* direct wire to motors) dropped L/R cosine similarity from `0.983 → 0.815` (`5.1×` sharper `mean |diff|`).
3. **Variance-reduced episode-level Exploratory Hebbian (`applyEpisodeFeedback`):** Mean-centering both presynaptic reservoir traces and motor action deviations slashes REINFORCE variance so a **single scalar `+1 / -1` signal** drives reliable discrimination and reversal.

**Next recommended step:** Wire `ReservoirBrain` (`src/engine/reservoirBrain.ts`) into a playable prototype mode — **Rule-Flip Sandbox** or **DishBrain Volley** — keeping legacy `organoidBrain.ts` v4 intact for old saves.
